"use client";

import { createContext, useCallback, useEffect, useEffectEvent, useMemo, useState } from "react";
import { type SocketFrame } from "@/domain/chat";
import { websocketUrl } from "../components/host";
import { useContext, useRef } from "react";
import { ConversationContext } from "./conversation-context";
import { ToastContext } from "./toast-context";
import { useAuth } from "./auth-context";
import { useLocalization } from "./localization-context";
import { getModeStatus } from "@/lib/api/mode-toggle";
import { getSelectedPreset } from "@/lib/preset-selection";
import { authHeaders } from "@/lib/auth-headers";
import { isDeliberateTeardown, isSocketDead } from "./socket/reconnect-policy";

export const SocketContext = createContext<{
  socketOnline: boolean;
  sendQuery: (
    user_id: string,
    query: string,
    conversation_id: string,
    query_id: string,
    tree_index?: number,
  ) => Promise<boolean>;
  /** Cancel a turn this socket started. False when there was nothing to cancel. */
  stopQuery: (query_id: string) => boolean;
}>({
  socketOnline: false,
  sendQuery: async () => false,
  stopQuery: () => false,
});

export const SocketProvider = ({ children }: { children: React.ReactNode }) => {
  const {
    setConversationStatus,
    setAllConversationStatuses,
    handleAllConversationsError,
    getAllEnabledCollections,
    handleWebsocketMessage,
  } = useContext(ConversationContext);

  const { showErrorToast, showSuccessToast } = useContext(ToastContext);
  const { user, isGuest } = useAuth(); // Get auth status
  // UI language: sent with every query so backend statuses/errors localize,
  // and used for the local optimistic "Thinking…" status + connect toast.
  const { prefs, t } = useLocalization();

  const [socketOnline, setSocketOnline] = useState(false);
  const [socket, setSocket] = useState<WebSocket>();
  /**
   * How many connections have been asked for.
   *
   * It was a boolean toggle, and a toggle can cancel itself: two watchdog
   * ticks that landed on the same value left the app with no socket at all.
   * A counter only ever moves forward.
   */
  const [reconnectCount, setReconnectCount] = useState(0);
  /**
   * The identity the current connection belongs to.
   *
   * The connection follows the identity: a first sign-in, an account switch
   * and a guest all need their own socket. The ref keeps the first render
   * from asking for a second connection for the identity the socket effect
   * has already opened.
   */
  const connectedKeyRef = useRef<string | null>(null);

  // The socket outlives the render that created it, so its message handler
  // must not close over that render's state: a frame that arrives minutes
  // later would be routed through a conversation list from the past.
  // useEffectEvent gives a stable callback that always calls the latest one.
  const handleFrame = useEffectEvent((message: SocketFrame) => {
    handleWebsocketMessage(message);
  });

  // Open a connection as soon as there is someone to connect for.
  useEffect(() => {
    const key = user?.id ?? (isGuest ? "guest" : null);
    if (!key) {
      // Signed out: the next identity is a new connection, even if it is the
      // same account signing in again.
      connectedKeyRef.current = null;
      return;
    }
    if (connectedKeyRef.current === key) return;
    connectedKeyRef.current = key;
    setReconnectCount((count) => count + 1);
  }, [user, isGuest]);

  // The watchdog: a socket that died on its own is replaced.
  //
  // It used to reconnect whenever the socket was "not online", and a socket
  // that is still connecting is not online yet — so the watchdog could abort
  // a healthy connection mid-handshake, and the browser reported that close
  // as an error. Only a socket that is really dead is replaced now.
  useEffect(() => {
    if (!user && !isGuest) return;

    const interval = setInterval(() => {
      if (socket) {
        // A socket that is connecting or open is doing its job.
        if (!isSocketDead(socket.readyState)) return;
      }
      setReconnectCount((count) => count + 1);
    }, 5000);

    return () => clearInterval(interval);
  }, [user, isGuest, socket]);

  useEffect(() => {
    // Don't connect if not authenticated
    if (reconnectCount === 0) return;
    if (!user && !isGuest) {
      return;
    }

    // A stop names a turn on one connection. The ids held for the previous
    // socket cannot cancel anything on this one.
    stoppedRef.current.clear();
    const localSocket = new WebSocket(websocketUrl("query"));

    // A socket that is being replaced on purpose is not a disconnection: its
    // close event must not report the backend as gone, or every reconnect
    // would mark every conversation as failed.
    let disposed = false;

    localSocket.onopen = () => {
      setSocketOnline(true);
      showSuccessToast(t("chat.connectedTo"));
      if (process.env.NODE_ENV === "development") {
        console.log("Socket opened");
      }
    };

    localSocket.onmessage = (event) => {
      try {
        // The backend sends its own frames as well as messages: the handshake
        // and the keep-alive carry no conversation at all.
        const frame: SocketFrame = JSON.parse(event.data);
        handleFrame(frame);
      } catch (error) {
        if (process.env.NODE_ENV === "development") {
          console.error(error);
        }
      }
    };

    localSocket.onerror = (error) => {
      // Closing a socket that is still CONNECTING makes the browser fire an
      // error ("WebSocket is closed before the connection is established").
      // That is our own teardown, not a dead backend: reporting it as one
      // put the workspace into its offline state — the banner, every
      // conversation marked failed, an error toast — for something we did.
      if (isDeliberateTeardown(disposed)) return;
      if (process.env.NODE_ENV === "development") {
        console.error("❌ WebSocket error:", error);
      }
      setSocketOnline(false);
      setSocket(undefined);
      setAllConversationStatuses("");
      handleAllConversationsError();
      // Don't show error toast - let user use app in offline mode
      if (process.env.NODE_ENV === "development") {
        showErrorToast("⚠️ Connection to backend lost (working in offline mode)");
      }
    };

    localSocket.onclose = () => {
      if (isDeliberateTeardown(disposed)) return;
      if (process.env.NODE_ENV === "development") {
        console.log("🔌 Socket closed");
      }
      setSocketOnline(false);
      setAllConversationStatuses("");
      setSocket(undefined);
      handleAllConversationsError();
      // Don't show error toast in production - silently retry
      if (process.env.NODE_ENV === "development") {
        showErrorToast("⚠️ Disconnected from backend");
      }
    };

    setSocket(localSocket);
    return () => {
      // Every reconnect used to leave the previous socket open: it stayed in
      // the browser, it kept receiving, and every frame it received was
      // delivered a second time. Closing on cleanup is what makes one socket
      // per connection.
      disposed = true;
      localSocket.close();
    };
    // Socket lifecycle is gated on the reconnect counter only: one socket per
    // connection, and the handlers read the current state at event time — the
    // frame handler is an effect event for exactly that reason.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reconnectCount]);

  const sendQuery = useCallback(
    async (
      user_id: string,
      query: string,
      conversation_id: string,
      query_id: string,
      tree_index: number = 0,
    ) => {
      // Guard: only send if the socket is actually open.
      // If we optimistically set status then fail to send, the status gets
      // permanently stuck at "Thinking..." and blocks all future queries.
      if (!socket || socket.readyState !== WebSocket.OPEN) {
        if (process.env.NODE_ENV === "development") {
          console.warn("sendQuery called with socket not OPEN, dropping message");
        }
        return Promise.resolve(false);
      }

      setConversationStatus(t("chat.statusThinking"), conversation_id);
      const enabled_collections = getAllEnabledCollections();

      // Fetch the current mode (cloud | local) at send-time so each message
      // carries the exact mode the user had when they clicked Send.
      let processing_mode = "cloud";
      try {
        const modeStatus = await getModeStatus();
        processing_mode = modeStatus.mode;
      } catch {
        // Fall back to cloud on network error — safe default
      }

      if (process.env.NODE_ENV === "development") {
        console.log(
          `Sending query with enabled collections: ${enabled_collections} to conversation ${conversation_id}`,
        );
      }

      try {
        // The preset is the conversation's remembered choice. The backend only
        // treats it as a request — it re-authorizes it against this caller and
        // falls back to the canonical graph with a trace line if it is gone.
        const presetId = getSelectedPreset(conversation_id);
        socket.send(
          JSON.stringify({
            authorization: authHeaders().Authorization,
            user_id,
            query,
            query_id,
            conversation_id,
            collection_names: enabled_collections,
            tree_index,
            processing_mode,
            // The backend resolves its statuses, errors and reasoning from this
            // locale, so the socket speaks the language the reader is in.
            locale: prefs.language,
            ...(presetId ? { preset_id: presetId } : {}),
          }),
        );
      } catch (err) {
        // send() threw (socket closed between the readyState check and the send call)
        setConversationStatus("", conversation_id);
        if (process.env.NODE_ENV === "development") {
          console.error("sendQuery socket.send() threw:", err);
        }
        return Promise.resolve(false);
      }

      return Promise.resolve(true);
    },
    [socket, getAllEnabledCollections, setConversationStatus, t, prefs.language],
  );

  /**
   * The turns already asked to stop, on this connection.
   *
   * The button stays a stop until the server's `completed` arrives, so a second
   * press lands inside that interval. The backend ignores a repeat; this keeps
   * the frame from going out twice at all.
   */
  const stoppedRef = useRef<Set<string>>(new Set());

  const stopQuery = useCallback(
    (query_id: string) => {
      if (!socket || socket.readyState !== WebSocket.OPEN) return false;
      if (stoppedRef.current.has(query_id)) return false;
      socket.send(JSON.stringify({ type: "stop", query_id }));
      // Recorded only once the frame is out: a write that threw must not leave
      // the turn marked as stopped when nothing was sent.
      stoppedRef.current.add(query_id);
      return true;
    },
    [socket],
  );

  const value = useMemo(
    () => ({ socketOnline, sendQuery, stopQuery }),
    [socketOnline, sendQuery, stopQuery],
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
};
