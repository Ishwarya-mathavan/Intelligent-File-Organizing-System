from __future__ import annotations
from typing import Dict, Optional, List, Set
import re


class TrieNode:
    def __init__(self) -> None:
        self.children: Dict[str, TrieNode] = {}
        self.is_end: bool = False
        self.doc_ids: Set[str] = set()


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
        node.is_end = True
        node.doc_ids.add(doc_id)

    def starts_with(self, prefix: str) -> Set[str]:
        node = self.root
        for ch in prefix.lower():
            if ch not in node.children:
                return set()
            node = node.children[ch]
        return set(node.doc_ids)


class SearchIndex:
    def __init__(self) -> None:
        self.filename_trie = Trie()
        self.content_trie = Trie()
        self.doc_store: Dict[str, Dict[str, str]] = {}

    def index_document(self, doc_id: str, filename: str, content: Optional[str]) -> None:
        self.doc_store[doc_id] = {"filename": filename, "content": content or ""}
        # Index filename tokens
        for token in re.findall(r"[A-Za-z0-9_\-]+", filename):
            self.filename_trie.insert(token, doc_id)
        # Index content tokens (truncated for efficiency)
        if content:
            limited = content[:50000]
            for token in re.findall(r"[A-Za-z0-9_\-]+", limited):
                self.content_trie.insert(token, doc_id)

    def search(self, query: str) -> List[Dict[str, str]]:
        if not query:
            return []
        doc_ids = set()
        for token in re.findall(r"[A-Za-z0-9_\-]+", query):
            doc_ids |= self.filename_trie.starts_with(token)
            doc_ids |= self.content_trie.starts_with(token)
        return [
            {"id": doc_id, **self.doc_store.get(doc_id, {})} for doc_id in doc_ids
        ]
