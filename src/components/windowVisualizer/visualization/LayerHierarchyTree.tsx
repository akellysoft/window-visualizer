import { useState, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ChevronRight, ChevronDown, Search } from "lucide-react";
import type { LayerHierarchyNode } from "@/types/surfaceFlingerTypes";

interface LayerHierarchyTreeProps {
  hierarchy: LayerHierarchyNode[];
  selectedLayerName?: string | null;
  onLayerSelect?: (name: string | null) => void;
  className?: string;
}

export default function LayerHierarchyTree({
  hierarchy,
  selectedLayerName,
  onLayerSelect,
  className,
}: LayerHierarchyTreeProps) {
  const [search, setSearch] = useState("");
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());

  const matchingIds = useMemo(() => {
    if (!search) return null;
    const ids = new Set<number>();
    const findMatches = (nodes: LayerHierarchyNode[]) => {
      for (const node of nodes) {
        if (node.name.toLowerCase().includes(search.toLowerCase())) {
          ids.add(node.id);
        }
        findMatches(node.children);
      }
    };
    findMatches(hierarchy);
    return ids;
  }, [hierarchy, search]);

  // Auto-expand parents of matching nodes
  const effectiveExpanded = useMemo(() => {
    if (!matchingIds) return expandedIds;
    const expanded = new Set(expandedIds);
    const expandParents = (nodes: LayerHierarchyNode[], parentIds: number[]) => {
      for (const node of nodes) {
        const currentPath = [...parentIds, node.id];
        if (matchingIds.has(node.id)) {
          for (const pid of parentIds) expanded.add(pid);
        }
        expandParents(node.children, currentPath);
      }
    };
    expandParents(hierarchy, []);
    return expanded;
  }, [hierarchy, matchingIds, expandedIds]);

  const toggleExpand = (id: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <div className={className}>
      <div className="relative mb-3">
        <Search className="absolute left-2 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          className="h-8 pl-7 text-xs"
          placeholder="레이어 검색..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="font-mono text-[11px] overflow-auto max-h-[400px]">
        {hierarchy.map((node) => (
          <HierarchyNode
            key={node.id}
            node={node}
            expandedIds={effectiveExpanded}
            matchingIds={matchingIds}
            selectedName={selectedLayerName}
            onToggle={toggleExpand}
            onSelect={onLayerSelect}
          />
        ))}
      </div>
    </div>
  );
}

function HierarchyNode({
  node,
  expandedIds,
  matchingIds,
  selectedName,
  onToggle,
  onSelect,
}: {
  node: LayerHierarchyNode;
  expandedIds: Set<number>;
  matchingIds: Set<number> | null;
  selectedName?: string | null;
  onToggle: (id: number) => void;
  onSelect?: (name: string | null) => void;
}) {
  const isExpanded = expandedIds.has(node.id);
  const hasChildren = node.children.length > 0;
  const isMatch = matchingIds?.has(node.id);
  const isSelected = selectedName === node.name;

  return (
    <div style={{ marginLeft: node.depth * 16 }}>
      <div
        className={`flex items-center gap-1 py-0.5 px-1 rounded hover:bg-accent cursor-pointer ${
          isSelected ? "bg-accent" : ""
        } ${isMatch ? "bg-yellow-100/50 dark:bg-yellow-900/20" : ""}`}
        onClick={() => {
          if (hasChildren) onToggle(node.id);
          onSelect?.(isSelected ? null : node.name);
        }}
      >
        {hasChildren ? (
          isExpanded ? (
            <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground" />
          )
        ) : (
          <span className="w-3 shrink-0" />
        )}
        <span className="truncate">{node.name}</span>
        <Badge variant="outline" className="ml-auto text-[9px] h-4 px-1 shrink-0">
          #{node.id}
        </Badge>
      </div>
      {isExpanded && hasChildren && (
        <div>
          {node.children.map((child) => (
            <HierarchyNode
              key={child.id}
              node={child}
              expandedIds={expandedIds}
              matchingIds={matchingIds}
              selectedName={selectedName}
              onToggle={onToggle}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}
