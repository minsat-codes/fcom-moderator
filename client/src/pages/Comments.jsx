import { useState } from "react";
import { api, usePoll, timeAgo } from "../api.js";

export default function Comments({ go }) {
  const [posts, setPosts] = useState([]);
  const [leads, setLeads] = useState([]);
  usePoll(() => {
    api.posts().then(setPosts).catch(() => {});
    api.leads().then(setLeads).catch(() => {});
  }, 2500);

  return (
    <div>
      <div className="page-head"><h1>Comments</h1><span className="muted">Auto-reply, move buyers to inbox, hide spam</span></div>
      <div className="grid-comments">
        <div>
          {posts.map((p) => <Post key={p.id} post={p} onNew={(c) =>
            setPosts((ps) => ps.map((x) => (x.id === p.id ? { ...x, comments: [...x.comments, c] } : x)))} />)}
        </div>
        <div className="panel">
          <h3>🎯 Leads from comments ({leads.length})</h3>
          {leads.length === 0 && <p className="muted">Comment "price?" on a post to create a lead.</p>}
          {leads.map((l, i) => (
            <div key={i} className="lead" onClick={() => go("inbox")}>
              <b>{l.name}</b> <small>{timeAgo(l.at)}</small>
              <div className="muted">"{l.comment}"</div>
              <small>Bot sent price in Messenger → open Inbox</small>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Post({ post, onNew }) {
  const [name, setName] = useState("Rafi Ahmed");
  const [text, setText] = useState("");

  async function submit(e) {
    e.preventDefault();
    if (!text.trim()) return;
    onNew(await api.comment(post.id, name, text));
    setText("");
  }

  return (
    <div className="fb-post">
      <div className="fb-head">
        <div className="avatar">D</div>
        <div><b>Deshi Fashion House</b><small>Sponsored · 🌐</small></div>
      </div>
      <p>{post.text}</p>
      <div className="fb-image">{post.image}</div>
      <div className="fb-comments">
        {post.comments.map((c) => (
          <div key={c.id} className={`fb-comment ${c.action}`}>
            <div className="avatar small">{c.name[0]}</div>
            <div className="grow">
              <div className="comment-bubble">
                <b>{c.name}</b>
                <span>{c.text}</span>
              </div>
              {c.action === "hidden" && <small className="hidden-note">🚫 Hidden by ModBot – {c.reason}</small>}
              {c.action === "replied" && (
                <div className="fb-reply">
                  <div className="avatar small">D</div>
                  <div className="comment-bubble page"><b>Deshi Fashion House</b><span>{c.publicReply}</span></div>
                </div>
              )}
              {c.action === "replied" && <small className="sent-note">✉️ Price sent privately in Messenger</small>}
            </div>
          </div>
        ))}
      </div>
      <form className="fb-input" onSubmit={submit}>
        <input className="name-input" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="grow" value={text} onChange={(e) => setText(e.target.value)}
          placeholder='Try: "price koto?", "www.earn-money.com", "fake page"' />
        <button className="primary">Comment</button>
      </form>
    </div>
  );
}
