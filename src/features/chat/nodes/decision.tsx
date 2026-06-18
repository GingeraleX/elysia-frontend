import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { useState } from "react";
import { motion } from "framer-motion";
import { useLocalization } from "@/contexts/localization-context";
import type { NodeData } from "@/lib/flow-nodes";

/**
 * One node of the flow canvas.
 *
 * The hint that the node can be opened used to be portalled to `document.body`
 * at `z-[10000]`, positioned from a `getBoundingClientRect` kept in step by
 * window resize and scroll listeners. Inside a panel that scrolls, none of
 * those events fire when the panel does, so the hint stayed where the node had
 * been — over the tab strip, in English. It is a line of the card now: it moves
 * with the node because it is part of it, and it costs no listeners at all.
 */

/**
 * What the card reads from the canvas.
 *
 * A pick of ReactFlow's props rather than all of them: the canvas passes the
 * whole node, and the card asks for the three fields it draws — so a test can
 * render one without inventing the seven it never looks at.
 */
type DecisionNodeProps = Pick<NodeProps<Node<NodeData>>, "id" | "data"> &
  Partial<Pick<NodeProps<Node<NodeData>>, "selected">> & {
    /** Keyboard activation. The pointer is handled by the canvas itself. */
    onNodeClick?: (nodeId: string, data: NodeData) => void;
  };

function DecisionNode({ id, data, selected, onNodeClick }: DecisionNodeProps) {
  const { t } = useLocalization();
  const [isHovered, setIsHovered] = useState(false);

  return (
    <motion.div
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.98 }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsHovered(true)}
      onBlur={() => setIsHovered(false)}
      role="button"
      tabIndex={onNodeClick ? 0 : -1}
      aria-pressed={selected}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        onNodeClick?.(id, data);
      }}
      data-node={id}
      className={[
        "relative flex h-[100px] w-[300px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg px-5",
        "transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight",
        data.choosen
          ? "border-2 border-accent bg-accent/15 text-accent"
          : "border border-secondary/30 bg-background_alt/70 text-secondary/70",
        isHovered && !data.choosen ? "border-secondary/60 bg-background_alt/90" : "",
        selected ? "ring-2 ring-highlight" : "",
      ].join(" ")}
    >
      {data.hop !== undefined && (
        // The step of the path the walk reached this node on. A turn that runs
        // more than one tool draws a path, and the numbers are what make it
        // followable.
        <span
          data-hop={data.hop}
          className="absolute left-2 top-2 flex h-5 w-5 items-center justify-center rounded-full border border-accent/40 bg-background/80 text-[11px] font-semibold tabular-nums text-accent"
        >
          {data.hop}
        </span>
      )}

      <Handle
        type="target"
        position={Position.Top}
        className={
          data.choosen ? "!bg-accent !border-accent" : "!bg-secondary/40 !border-secondary/40"
        }
      />

      <p className="w-full truncate text-center text-[15px] font-semibold">{data.text}</p>
      {/* The space is reserved whether the hint is showing or not, so pointing
          at a node never moves the text the reader was reading. */}
      <span
        className={`text-[10.5px] transition-opacity duration-200 ${
          isHovered || selected ? "opacity-70" : "opacity-0"
        }`}
      >
        {t("chat.nodeHint")}
      </span>

      <Handle
        type="source"
        position={Position.Bottom}
        id="a"
        className={
          data.choosen ? "!bg-accent !border-accent" : "!bg-secondary/40 !border-secondary/40"
        }
      />
    </motion.div>
  );
}

export default DecisionNode;
