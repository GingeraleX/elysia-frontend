"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

import {
  ReactFlow,
  useNodesState,
  useEdgesState,
  Node,
  Edge,
  ConnectionLineType,
  Position,
  ReactFlowInstance,
  Background,
} from "@xyflow/react";
import dagre from "dagre";

import "@xyflow/react/dist/style.css";

import DecisionNode from "./nodes/decision";
import NodeDetailsSidebar, { NodeData } from "./node-details-sidebar";
import {
  FlowTurn,
  answerLeafOf,
  reasoningForNode,
  traversedNodes,
  rootNodeIdOf,
} from "@/app/utils/flow-graph";

interface FlowDisplayProps {
  /** One entry per routed turn: the graph available then plus the hops taken. */
  turns: FlowTurn[];
}

const FlowDisplay: React.FC<FlowDisplayProps> = ({ turns }) => {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedNodeData, setSelectedNodeData] = useState<NodeData | null>(
    null
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const handleNodeClick = (nodeData: NodeData) => {
    setSelectedNodeData(nodeData);
    setSelectedNodeId(nodeData.originalId || null);
    setSidebarOpen(true);
  };

  const handleSidebarClose = () => {
    setSidebarOpen(false);
    setSelectedNodeData(null);
    setSelectedNodeId(null);
  };

  const nodeTypes = useMemo(
    () => ({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      decision: (props: any) => (
        <DecisionNode
          {...props}
          onNodeClick={handleNodeClick}
          selected={selectedNodeId === props.data.originalId}
        />
      ),
    }),
    [selectedNodeId]
  );

  const nodeWidth = 300;
  const nodeHeight = 100;

  // Dagre layout for one turn's graph. A fresh graph per call keeps turns from
  // accumulating stale nodes in the shared layout instance.
  const getLayoutedElements = (
    nodes: Node[],
    edges: Edge[],
    direction = "TB"
  ) => {
    const dagreGraph = new dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
    const isHorizontal = direction === "LR";
    dagreGraph.setGraph({
      rankdir: direction,
      ranksep: 120, // Increased vertical spacing for better visual hierarchy
      nodesep: 150, // Increased horizontal spacing for more breathing room
    });

    nodes.forEach((node) => {
      dagreGraph.setNode(node.id, { width: nodeWidth, height: nodeHeight });
    });

    edges.forEach((edge) => {
      dagreGraph.setEdge(edge.source, edge.target);
    });

    dagre.layout(dagreGraph);

    const newNodes = nodes.map((node) => {
      const nodeWithPosition = dagreGraph.node(node.id);
      const newNode = {
        ...node,
        targetPosition: isHorizontal ? Position.Left : Position.Top,
        sourcePosition: isHorizontal ? Position.Right : Position.Bottom,
        position: {
          x: nodeWithPosition.x - nodeWidth / 2,
          y: nodeWithPosition.y - nodeHeight / 2,
        },
      };

      return newNode;
    });

    return { nodes: newNodes, edges };
  };

  // Build the react-flow nodes + structural edges for one turn, highlighting the
  // hops the traversal actually took. Node ids are namespaced by turn index so
  // several turns can share the canvas without colliding.
  const createNodesEdges = (turn: FlowTurn, index: number) => {
    const flowNodes: Node[] = [];
    const flowEdges: Edge[] = [];
    const graph = turn.graph;

    const rfId = (nodeId: string) => `${index}:${nodeId}`;
    const traversed = traversedNodes(turn.edges);
    const takenEdges = new Set(turn.edges.map((e) => `${e.from}->${e.to}`));

    // One node per graph node. A node is "chosen" when the traversal passed
    // through it; its reasoning is the hop that entered it (edges carry the
    // decision text, nodes never do).
    for (const [nodeId, graphNode] of Object.entries(graph.nodes)) {
      flowNodes.push({
        id: rfId(nodeId),
        type: "decision",
        data: {
          text: graphNode.name,
          description: graphNode.description ?? undefined,
          instruction: graphNode.instruction ?? undefined,
          choosen: traversed.has(nodeId),
          reasoning: reasoningForNode(turn.edges, nodeId),
          originalId: nodeId,
        },
        position: { x: 0, y: 0 },
      });
    }

    // Structural edges from the graph; lit up when the traversal took that hop.
    for (const [from, to] of graph.edges) {
      const taken = takenEdges.has(`${from}->${to}`);
      flowEdges.push({
        id: `edge-${rfId(from)}-${rfId(to)}`,
        source: rfId(from),
        target: rfId(to),
        type: "smoothstep",
        animated: taken,
        style: taken
          ? {
              stroke: "hsl(var(--accent))",
              strokeWidth: 3,
              filter: "drop-shadow(0 0 6px hsl(var(--accent) / 0.6))",
            }
          : {
              stroke: "hsl(var(--secondary) / 0.3)",
              strokeWidth: 1,
            },
      });
    }

    const leafId = answerLeafOf(turn.edges);
    const rootId = rootNodeIdOf(graph);
    return {
      ...getLayoutedElements(flowNodes, flowEdges),
      leafNodeId: leafId ? rfId(leafId) : null,
      rootNodeId: rootId ? rfId(rootId) : null,
    };
  };

  useEffect(() => {
    if (turns.length > 0) {
      let allNodes: Node[] = [];
      let allEdges: Edge[] = [];

      // Store turn results to connect them vertically
      const turnResults: Array<{
        nodes: Node[];
        edges: Edge[];
        leafNodeId: string | null;
        rootNodeId: string | null;
      }> = [];

      // Draw every routed turn; before the first answer `turns` is the single
      // un-highlighted available graph, so the canvas is never empty.
      turns.forEach((turn, index) => {
        turnResults.push(createNodesEdges(turn, index));
      });

      // Create a flowing, organic layout with branching structure
      const createFlowingLayout = () => {
        const centerX = 0;
        let currentY = 0;
        const branchSpacing = 800; // Horizontal spacing for tree branches
        const verticalFlow = 400; // Vertical flow between turns

        turnResults.forEach((result, index) => {
          // Create a flowing branch pattern - alternate sides and angles
          const isEvenTree = index % 2 === 0;
          const branchAngle = isEvenTree ? -0.3 : 0.3; // Slight angle for organic feel
          const horizontalOffset = isEvenTree
            ? -Math.abs(Math.sin(index * 0.5)) * branchSpacing
            : Math.abs(Math.sin(index * 0.5)) * branchSpacing;

          // Apply sophisticated positioning with curves and flow
          const offsetNodes = result.nodes.map((node, nodeIndex) => {
            const depthFactor = node.position.y / 100; // Use original tree depth
            const organicOffsetX =
              horizontalOffset + Math.cos(index + nodeIndex * 0.3) * 50;
            const organicOffsetY =
              currentY + Math.sin(index * 0.4 + nodeIndex * 0.2) * 30;

            return {
              ...node,
              position: {
                x:
                  centerX +
                  node.position.x +
                  organicOffsetX +
                  depthFactor * branchAngle * 100,
                y: organicOffsetY + node.position.y,
              },
            };
          });

          allNodes = [...allNodes, ...offsetNodes];
          allEdges = [...allEdges, ...result.edges];

          // Link one turn's answer to the next turn's root, so the conversation
          // reads top-to-bottom as a chain of queries.
          if (
            index < turnResults.length - 1 &&
            result.leafNodeId &&
            turnResults[index + 1].rootNodeId
          ) {
            const nextRootId = turnResults[index + 1].rootNodeId;

            allEdges.push({
              id: `inter-tree-edge-${index}-${index + 1}`,
              source: result.leafNodeId!,
              target: nextRootId!,
              type: "smoothstep",
              animated: true,
              style: {
                stroke: "hsl(var(--highlight))",
                strokeWidth: 5,
                strokeDasharray: "8,4",
                filter:
                  "drop-shadow(0 0 12px hsl(var(--highlight) / 0.6)) drop-shadow(0 0 24px hsl(var(--highlight) / 0.3))",
                background:
                  "linear-gradient(90deg, hsl(var(--highlight)), hsl(var(--accent)))",
              },
              label: `Query ${index + 2}`,
              labelStyle: {
                fill: "hsl(var(--highlight))",
                fontWeight: "bold",
                fontSize: "14px",
                textShadow: "0 0 8px hsl(var(--highlight) / 0.8)",
              },
              labelBgStyle: {
                fill: "hsl(var(--background))",
                fillOpacity: 0.9,
                stroke: "hsl(var(--highlight))",
                strokeWidth: 2,
                filter: "drop-shadow(0 2px 8px rgba(0,0,0,0.3))",
              },
            });
          }

          // Progressive vertical flow with increasing spacing for dramatic effect
          const turnHeight =
            result.nodes.length > 0
              ? Math.max(...result.nodes.map((node) => node.position.y)) -
                Math.min(...result.nodes.map((node) => node.position.y)) +
                nodeHeight
              : nodeHeight;

          currentY += turnHeight + verticalFlow + index * 50; // Exponential spacing
        });
      };

      createFlowingLayout();

      setNodes(allNodes);
      setEdges(allEdges);

      // Reset fitView flag so it will be called again for new layout
      fitViewCalledRef.current = false;
    } else {
      setNodes([]);
      setEdges([]);
    }
    // createNodesEdges/setNodes/setEdges are stable; rebuild only when the turn data changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turns]);

  // Store the ReactFlow instance
  const [reactFlowInstance, setReactFlowInstance] =
    useState<ReactFlowInstance | null>(null);
  const fitViewCalledRef = useRef(false);

  useEffect(() => {
    if (reactFlowInstance && nodes.length > 0 && !fitViewCalledRef.current) {
      // Delay to ensure nodes are rendered, then fit view with better parameters
      setTimeout(() => {
        reactFlowInstance.fitView({
          duration: 1500,
          minZoom: 0.1,
          maxZoom: 1,
          padding: 0.2, // 20% padding around the graph
        });
        fitViewCalledRef.current = true;
      }, 100);
    }
  }, [reactFlowInstance, nodes]);

  return (
    <div
      className={`flex justify-center w-full items-center overflow-hidden transition-all duration-300 relative`}
    >
      <div style={{ width: "100vw", height: "100vh" }}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          connectionLineType={ConnectionLineType.SmoothStep}
          onEdgesChange={onEdgesChange}
          nodesDraggable={false}
          draggable={true}
          panOnDrag={true}
          zoomOnScroll={true}
          minZoom={0.1}
          maxZoom={2}
          onInit={setReactFlowInstance}
          className="transition-all duration-300"
        >
          <Background gap={20} size={2} color="hsl(var(--foreground))" />
        </ReactFlow>
      </div>

      {/* Node Details Sidebar */}
      <NodeDetailsSidebar
        isOpen={sidebarOpen}
        nodeData={selectedNodeData}
        onClose={handleSidebarClose}
      />
    </div>
  );
};

export default FlowDisplay;
