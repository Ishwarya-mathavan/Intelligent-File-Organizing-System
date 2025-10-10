from __future__ import annotations
from typing import List, Dict, Optional
from dataclasses import dataclass, field


@dataclass
class TreeNode:
    name: str
    path: str
    is_dir: bool
    children: List["TreeNode"] = field(default_factory=list)
    files: List[Dict[str, str]] = field(default_factory=list)

    def add_child(self, node: "TreeNode") -> None:
        self.children.append(node)


class NaryTree:
    def __init__(self, root_name: str, root_path: str) -> None:
        self.root = TreeNode(name=root_name, path=root_path, is_dir=True)

    def to_dict(self, node: Optional[TreeNode] = None) -> Dict:
        node = node or self.root
        return {
            "name": node.name,
            "path": node.path,
            "is_dir": node.is_dir,
            "files": node.files,
            "children": [self.to_dict(child) for child in node.children],
        }
