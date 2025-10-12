from __future__ import annotations
from typing import Dict, Optional, List, Set, Tuple
import re
from difflib import SequenceMatcher


class TrieNode:
    def __init__(self) -> None:
        self.children: Dict[str, TrieNode] = {}
        self.is_end: bool = False
        self.doc_ids: Set[str] = set()
        self.frequency: int = 0


class Trie:
    def __init__(self) -> None:
        self.root = TrieNode()

    def insert(self, word: str, doc_id: str) -> None:
        node = self.root
        for ch in word.lower():
            if ch not in node.children:
                node.children[ch] = TrieNode()
            node = node.children[ch]
            node.doc_ids.add(doc_id)
            node.frequency += 1
        node.is_end = True
        node.doc_ids.add(doc_id)

    def starts_with(self, prefix: str) -> Set[str]:
        node = self.root
        for ch in prefix.lower():
            if ch not in node.children:
                return set()
            node = node.children[ch]
        return set(node.doc_ids)

    def fuzzy_search(self, query: str, max_distance: int = 2) -> List[Tuple[str, float]]:
        """Fuzzy search with edit distance"""
        results = []
        query_lower = query.lower()
        
        def dfs(node: TrieNode, current_word: str, remaining_distance: int):
            if remaining_distance < 0:
                return
            
            if node.is_end and current_word:
                # Calculate similarity score
                similarity = SequenceMatcher(None, query_lower, current_word).ratio()
                if similarity > 0.3:  # Minimum similarity threshold
                    results.append((current_word, similarity))
            
            # Try exact matches first
            for char, child_node in node.children.items():
                new_word = current_word + char
                if char in query_lower:
                    dfs(child_node, new_word, remaining_distance)
                else:
                    # Try with reduced distance for fuzzy matching
                    dfs(child_node, new_word, remaining_distance - 1)
        
        dfs(self.root, "", max_distance)
        return sorted(results, key=lambda x: x[1], reverse=True)


class SearchIndex:
    def __init__(self) -> None:
        self.filename_trie = Trie()
        self.content_trie = Trie()
        self.doc_store: Dict[str, Dict[str, str]] = {}
        self.word_frequency: Dict[str, int] = {}

    def index_document(self, doc_id: str, filename: str, content: Optional[str]) -> None:
        self.doc_store[doc_id] = {"filename": filename, "content": content or ""}
        
        # Index filename tokens
        filename_tokens = re.findall(r"[A-Za-z0-9_\-]+", filename)
        for token in filename_tokens:
            self.filename_trie.insert(token, doc_id)
            self.word_frequency[token.lower()] = self.word_frequency.get(token.lower(), 0) + 1
        
        # Index content tokens (truncated for efficiency)
        if content:
            limited = content[:50000]
            content_tokens = re.findall(r"[A-Za-z0-9_\-]+", limited)
            for token in content_tokens:
                self.content_trie.insert(token, doc_id)
                self.word_frequency[token.lower()] = self.word_frequency.get(token.lower(), 0) + 1

    def search(self, query: str, fuzzy: bool = True) -> List[Dict[str, str]]:
        if not query:
            # Return all documents when query is empty
            return [
                {"id": doc_id, **self.doc_store.get(doc_id, {})} for doc_id in self.doc_store.keys()
            ]
        
        doc_ids = set()
        query_tokens = re.findall(r"[A-Za-z0-9_\-]+", query)
        
        for token in query_tokens:
            # Exact prefix search
            exact_matches = self.filename_trie.starts_with(token)
            doc_ids |= exact_matches
            
            exact_matches = self.content_trie.starts_with(token)
            doc_ids |= exact_matches
            
            # Fuzzy search if enabled
            if fuzzy and len(token) > 2:
                # Fuzzy search in filenames
                fuzzy_results = self.filename_trie.fuzzy_search(token)
                for word, score in fuzzy_results[:5]:  # Top 5 fuzzy matches
                    fuzzy_docs = self.filename_trie.starts_with(word)
                    doc_ids |= fuzzy_docs
                
                # Fuzzy search in content
                fuzzy_results = self.content_trie.fuzzy_search(token)
                for word, score in fuzzy_results[:5]:  # Top 5 fuzzy matches
                    fuzzy_docs = self.content_trie.starts_with(word)
                    doc_ids |= fuzzy_docs
        
        # Score and rank results
        results = []
        for doc_id in doc_ids:
            doc_data = self.doc_store.get(doc_id, {})
            if doc_data:
                score = self._calculate_relevance_score(query, doc_data)
                results.append({"id": doc_id, "score": score, **doc_data})
        
        # Sort by relevance score
        results.sort(key=lambda x: x.get("score", 0), reverse=True)
        return results

    def rebuild_index_from_database(self, file_metadata_list) -> None:
        """Rebuild the search index from existing file metadata"""
        # Clear existing index
        self.filename_trie = Trie()
        self.content_trie = Trie()
        self.doc_store = {}
        self.word_frequency = {}
        
        # Re-index all files
        for file_meta in file_metadata_list:
            try:
                # Try to extract text content for indexing
                from pathlib import Path
                file_path = Path(file_meta.rel_path)
                if file_path.exists() and file_path.stat().st_size < 1024 * 1024:  # Only for files < 1MB
                    try:
                        from ..services.extract import extract_text_from_file
                        content = extract_text_from_file(file_path)
                    except Exception:
                        content = ""
                else:
                    content = ""
                
                # Index the document
                self.index_document(
                    doc_id=str(file_meta.id),
                    filename=file_meta.filename,
                    content=content
                )
            except Exception as e:
                # If individual file fails, continue with others
                print(f"Failed to index file {file_meta.filename}: {e}")
                # Still index filename even if content extraction fails
                self.index_document(
                    doc_id=str(file_meta.id),
                    filename=file_meta.filename,
                    content=""
                )

    def _calculate_relevance_score(self, query: str, doc_data: Dict[str, str]) -> float:
        """Calculate relevance score based on multiple factors"""
        score = 0.0
        query_lower = query.lower()
        filename = doc_data.get("filename", "").lower()
        content = doc_data.get("content", "").lower()
        
        # Exact filename match gets highest score
        if query_lower in filename:
            score += 10.0
        
        # Filename starts with query
        if filename.startswith(query_lower):
            score += 8.0
        
        # Content contains query
        if query_lower in content:
            score += 5.0
        
        # Word frequency bonus (rarer words get higher scores)
        query_words = re.findall(r"[A-Za-z0-9_\-]+", query_lower)
        for word in query_words:
            freq = self.word_frequency.get(word, 1)
            # Inverse frequency scoring
            score += 1.0 / (1.0 + freq * 0.1)
        
        return score
