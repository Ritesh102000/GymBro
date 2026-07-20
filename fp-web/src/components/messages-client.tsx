"use client";

import { useEffect, useState, type FormEvent } from "react";
type Conversation = {
  id: string;
  peer: string;
  last_message: string | null;
  engagement_id: string | null;
};
type Message = {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

export function MessagesClient({ userId }: { userId: string }) {
  const [threads, setThreads] = useState<Conversation[]>([]);
  const [active, setActive] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [status, setStatus] = useState("Loading conversations…");
  async function loadThreads() {
    const response = await fetch("/api/backend/conversations");
    if (!response.ok) {
      setStatus("Could not load messages");
      return;
    }
    const data = (await response.json()).data as Conversation[];
    setThreads(data);
    setActive((current) => current || data[0]?.id || "");
    setStatus("");
  }
  async function loadMessages(id: string) {
    if (!id) {
      setMessages([]);
      return;
    }
    const response = await fetch(`/api/backend/conversations/${id}/messages`);
    if (response.ok) setMessages((await response.json()).data);
  }
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadThreads();
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadMessages(active);
  }, [active]);
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = new FormData(form).get("message")?.toString().trim();
    if (!input || !active) return;
    const response = await fetch(
      `/api/backend/conversations/${active}/messages`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: input,
          client_message_id: crypto.randomUUID(),
        }),
      },
    );
    const body = await response.json();
    if (!response.ok) {
      setStatus(body.message ?? "Message was not sent");
      return;
    }
    form.reset();
    setMessages((current) => [...current, body]);
    void loadThreads();
  }
  const current = threads.find((thread) => thread.id === active);
  return (
    <div className="page messagePage">
      <section className="threadList">
        <span className="eyebrow">CLIENT-SAFE CHAT</span>
        <h1>Conversations</h1>
        {threads.map((thread) => (
          <button
            className={thread.id === active ? "thread active" : "thread"}
            onClick={() => setActive(thread.id)}
            key={thread.id}
          >
            <span className="avatar">
              {thread.peer
                .split(" ")
                .map((part) => part[0])
                .join("")
                .slice(0, 2)}
            </span>
            <span>
              <strong>{thread.peer}</strong>
              <small>
                {thread.last_message ?? "Private coaching conversation"}
              </small>
            </span>
          </button>
        ))}
        {!threads.length && !status && (
          <p className="emptyHint">
            Private chat unlocks once a three-week package payment is verified.
          </p>
        )}
      </section>
      <section className="chat">
        <header>
          <span className="avatar">
            {current?.peer.slice(0, 2).toUpperCase() ?? "GB"}
          </span>
          <div>
            <strong>{current?.peer ?? "Select a conversation"}</strong>
            <small>
              {current?.engagement_id
                ? "Verified trainer-client relationship"
                : "GymBro conversation"}
            </small>
          </div>
        </header>
        <div className="chatBody">
          {messages.map((message) => (
            <p
              className={
                message.sender_id === userId
                  ? "bubble outgoing"
                  : "bubble incoming"
              }
              key={message.id}
            >
              {message.body}
              <small>
                {new Date(message.created_at).toLocaleTimeString([], {
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </small>
            </p>
          ))}
          {!messages.length && (
            <span className="dateChip">
              Keep scheduling and contact details inside GymBro
            </span>
          )}
        </div>
        <form className="composer" onSubmit={send}>
          <input
            name="message"
            aria-label="Message"
            placeholder="Write a message…"
            disabled={!active}
          />
          <button disabled={!active}>Send</button>
        </form>
        {status && <p className="formError">{status}</p>}
      </section>
    </div>
  );
}
