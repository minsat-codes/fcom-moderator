import { useState } from "react";
import { api, usePoll, timeAgo, taka } from "../api.js";
import { toast } from "../components/Toast.jsx";

const IMAGES = ["👔", "👕", "🧥", "🥻", "👗", "👟", "🎁", "🛍️", "🔥"];

export default function Posts({ go, session }) {
  const [posts, setPosts] = useState([]);
  const [view, setView] = useState("all");
  const load = () => api.posts().then(setPosts).catch(() => {});
  usePoll(load, 3000);

  const shown = posts.filter((p) => view === "all" || (view === "ads" ? p.sponsored : p.status === "scheduled"));
  const leads = posts.flatMap((p) => p.comments.filter((c) => c.action === "replied").map((c) => ({ ...c, postText: p.text }))).sort((a, b) => b.created_at - a.created_at);

  return (
    <div>
      <div className="page-head"><h1>Posts & Comments</h1><span className="muted">Schedule posts · auto-reply comments · hide spam · see which post sells</span></div>
      <div className="grid-comments">
        <div>
          <Composer onDone={load} />
          <div className="tabs">
            {[["all", "All posts"], ["ads", "📢 Ads only"], ["scheduled", "🕒 Scheduled"]].map(([k, l]) => (
              <button key={k} className={view === k ? "on" : ""} onClick={() => setView(k)}>{l}</button>
            ))}
          </div>
          {shown.length === 0 && <p className="muted pad">Nothing here yet.</p>}
          {shown.map((p) => <Post key={p.id} post={p} shopName={session.shop.name} reload={load} />)}
        </div>
        <div className="panel sticky">
          <h3>🎯 Leads from comments ({leads.length})</h3>
          {leads.length === 0 && <p className="muted">Comment "price?" on a post to create a lead.</p>}
          {leads.slice(0, 12).map((l) => (
            <div key={l.id} className="lead" onClick={() => go("inbox")}>
              <div className="row-between"><b>{l.author}</b><small>{timeAgo(l.created_at)}</small></div>
              <div className="muted">"{l.text}"</div>
              <small>✉️ Price sent in Messenger → open Inbox</small>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Composer({ onDone }) {
  const [text, setText] = useState("");
  const [image, setImage] = useState("👔");
  const [sponsored, setSponsored] = useState(false);
  const [when, setWhen] = useState("");
  async function submit(e) {
    e.preventDefault();
    try {
      await api.addPost({ text, image, sponsored, scheduledAt: when || null });
      toast(when ? "Post scheduled 🕒" : "Post published ✅");
      setText(""); setWhen(""); onDone();
    } catch (err) { toast(err.message, "error"); }
  }
  return (
    <form className="panel composer-card" onSubmit={submit}>
      <h3>✍️ Create post</h3>
      <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a post for your Facebook page… e.g. Eid offer! 10% off on all panjabi 🔥" rows={3} />
      <div className="row-gap wrap">
        <div className="emoji-pick">{IMAGES.map((i) => <button type="button" key={i} className={image === i ? "on" : ""} onClick={() => setImage(i)}>{i}</button>)}</div>
        <label className="check"><input type="checkbox" checked={sponsored} onChange={(e) => setSponsored(e.target.checked)} /> Sponsored (ad)</label>
        <label className="inline">Schedule <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></label>
        <button className="primary">{when ? "Schedule" : "Publish now"}</button>
      </div>
    </form>
  );
}

function Post({ post, shopName, reload }) {
  const [author, setAuthor] = useState("Rafi Ahmed");
  const [text, setText] = useState("");
  const i = post.insights;

  async function submit(e) {
    e.preventDefault();
    if (!text.trim()) return;
    try { await api.comment(post.id, author, text); setText(""); reload(); } catch (err) { toast(err.message, "error"); }
  }
  async function act(fn, msg) { try { await fn(); toast(msg); reload(); } catch (e) { toast(e.message, "error"); } }

  return (
    <div className={`fb-post ${post.status}`}>
      <div className="fb-head">
        <div className="avatar">{shopName[0]}</div>
        <div className="grow">
          <b>{shopName}</b>
          <small>
            {post.status === "scheduled" ? `🕒 Scheduled · ${new Date(post.scheduled_at).toLocaleString()}` :
              post.status === "failed" ? `❌ Failed: ${post.error}` : `${post.sponsored ? "Sponsored" : "Posted"} · ${timeAgo(post.published_at)} · 🌐`}
          </small>
        </div>
        {post.status === "scheduled" && <button className="small" onClick={() => act(() => api.updatePost(post.id, { publishNow: true }), "Publishing within 30 seconds…")}>Publish now</button>}
        {post.status === "published" && (
          <button className="small ghost" onClick={() => act(() => api.updatePost(post.id, { sponsored: !post.sponsored }), post.sponsored ? "Marked as normal post" : "Marked as ad")}>
            {post.sponsored ? "📢 Ad" : "Mark as ad"}
          </button>
        )}
        <button className="small ghost" onClick={() => window.confirm("Delete this post?") && act(() => api.deletePost(post.id), "Post deleted")}>🗑</button>
      </div>
      <p>{post.text}</p>
      <div className="fb-image">{post.image}</div>
      {post.status === "published" && (
        <div className="insights">
          <span>💬 <b>{i.comments}</b> comments</span><span>🎯 <b>{i.leads}</b> leads</span>
          <span>🚫 <b>{i.hidden}</b> hidden</span><span>📦 <b>{i.orders}</b> orders</span><span>💰 <b>{taka(i.revenue)}</b></span>
        </div>
      )}
      <div className="fb-comments">
        {post.comments.map((c) => (
          <div key={c.id} className={`fb-comment ${c.action}`}>
            <div className="avatar small">{c.author[0]}</div>
            <div className="grow">
              <div className="comment-bubble"><b>{c.author}</b><span>{c.text}</span></div>
              {c.action === "hidden" && <small className="hidden-note">🚫 Hidden by ModBot – {c.reason}</small>}
              {c.action === "replied" && (
                <>
                  <div className="fb-reply">
                    <div className="avatar small">{shopName[0]}</div>
                    <div className="comment-bubble page"><b>{shopName}</b><span>{c.public_reply}</span></div>
                  </div>
                  <small className="sent-note">✉️ Price sent privately in Messenger</small>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
      {post.status === "published" && (
        <form className="fb-input" onSubmit={submit}>
          <input className="name-input" value={author} onChange={(e) => setAuthor(e.target.value)} />
          <input className="grow" value={text} onChange={(e) => setText(e.target.value)} placeholder='Try: "price koto?", "www.earn-money.com", "fake page"' />
          <button className="primary">Comment</button>
        </form>
      )}
    </div>
  );
}
