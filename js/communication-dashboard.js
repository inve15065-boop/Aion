import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-auth.js";
import {
  collection, doc, getDoc, getDocs, addDoc, updateDoc,
  query, where, orderBy, onSnapshot, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.2.0/firebase-firestore.js";

// ── State ──────────────────────────────────────────────────────────────────
let currentUser   = null;
let currentName   = "";
let currentRole   = "";
let activeChatUid = null;
let activeChatName = "";
let activeForumId  = null;
let unsubChat      = null;
let unsubNotif     = null;
let unsubForum     = null;

// ── Auth ───────────────────────────────────────────────────────────────────
onAuthStateChanged(auth, async (user) => {
  if (!user) { window.location.href = "../login.html"; return; }

  const snap = await getDoc(doc(db, "users", user.uid));
  if (!snap.exists()) { window.location.href = "../login.html"; return; }

  currentUser = user;
  currentName = snap.data().name || "User";
  currentRole = snap.data().role || "student";

  document.getElementById("user-name").textContent = currentName;

  // Show broadcast nav for admin/coo
  if (currentRole === "admin" || currentRole === "coo") {
    document.getElementById("admin-broadcast").style.display = "block";
  }
  // Show webinar schedule form for trainer/admin/coo
  if (["trainer", "admin", "coo"].includes(currentRole)) {
    document.getElementById("webinar-schedule-form").style.display = "block";
  }

  setupNav();
  setupMessages();
  setupForums();
  setupNotifications();
  setupWebinars();
  setupBroadcast();

  loadConversations();
  startNotificationListener();
});

document.getElementById("logout-btn").addEventListener("click", async () => {
  await signOut(auth);
  window.location.href = "../login.html";
});

// ── Navigation ─────────────────────────────────────────────────────────────
function setupNav() {
  document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", e => {
      e.preventDefault();
      document.querySelectorAll(".nav-link").forEach(l => l.classList.remove("active"));
      link.classList.add("active");
      document.querySelectorAll(".content-section").forEach(s => s.classList.remove("active"));
      const id = link.getAttribute("data-section");
      document.getElementById(id).classList.add("active");
      if (id === "forums")        loadForums();
      if (id === "webinars")      loadWebinars();
      if (id === "notifications") { /* already live */ }
    });
  });
}

// ── MESSAGES ───────────────────────────────────────────────────────────────
function setupMessages() {
  // User search to start new conversation
  const searchInput = document.getElementById("user-search-input");
  const resultsDiv  = document.getElementById("user-search-results");

  let searchTimer = null;
  searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    const q = searchInput.value.trim().toLowerCase();
    if (!q) { resultsDiv.innerHTML = ""; return; }
    searchTimer = setTimeout(() => searchUsers(q, resultsDiv), 300);
  });

  // Send message on button click or Enter
  document.getElementById("send-chat-btn").addEventListener("click", sendChatMessage);
  document.getElementById("chat-input").addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChatMessage(); }
  });
}

async function searchUsers(term, container) {
  container.innerHTML = "<div style='padding:8px 12px;font-size:12px;color:var(--text-light);'>Searching...</div>";
  try {
    const snap = await getDocs(collection(db, "users"));
    const results = snap.docs
      .map(d => ({ uid: d.id, ...d.data() }))
      .filter(u => u.uid !== currentUser.uid &&
        (u.name?.toLowerCase().includes(term) || u.email?.toLowerCase().includes(term))
      )
      .slice(0, 8);

    if (results.length === 0) {
      container.innerHTML = "<div style='padding:8px 12px;font-size:12px;color:var(--text-light);'>No users found</div>";
      return;
    }
    container.innerHTML = results.map(u => `
      <div class="user-result" data-uid="${u.uid}" data-name="${escHtml(u.name)}">
        ${escHtml(u.name)} <span style="opacity:0.5;font-size:11px;">(${u.role})</span>
      </div>
    `).join("");

    container.querySelectorAll(".user-result").forEach(el => {
      el.addEventListener("click", () => {
        openChat(el.dataset.uid, el.dataset.name);
        container.innerHTML = "";
        document.getElementById("user-search-input").value = "";
      });
    });
  } catch (err) {
    container.innerHTML = "";
    console.error("Search error:", err);
  }
}

async function loadConversations() {
  const list = document.getElementById("conversations-list");
  list.innerHTML = "<div style='padding:12px;font-size:12px;color:var(--text-light);'>Loading...</div>";

  try {
    // Get all messages involving current user
    const [sentSnap, recvSnap] = await Promise.all([
      getDocs(query(collection(db, "messages"), where("senderId", "==", currentUser.uid))),
      getDocs(query(collection(db, "messages"), where("recipientId", "==", currentUser.uid)))
    ]);

    const convMap = new Map(); // uid → { name, lastMsg, lastTime, unread }

    const process = (msgData, otherUid, otherName, unread) => {
      const existing = convMap.get(otherUid);
      if (!existing || msgData.createdAt > existing.lastTime) {
        convMap.set(otherUid, {
          uid: otherUid,
          name: otherName || otherUid,
          lastMsg: msgData.message,
          lastTime: msgData.createdAt,
          unread: unread && !msgData.read
        });
      }
    };

    // Fetch names for sent messages (we know recipientId but not name)
    const recipientIds = [...new Set(sentSnap.docs.map(d => d.data().recipientId))];
    const nameCache = {};
    await Promise.all(recipientIds.map(async uid => {
      const u = await getDoc(doc(db, "users", uid));
      nameCache[uid] = u.exists() ? u.data().name : uid;
    }));

    sentSnap.docs.forEach(d => {
      const m = d.data();
      process(m, m.recipientId, nameCache[m.recipientId], false);
    });
    recvSnap.docs.forEach(d => {
      const m = d.data();
      process(m, m.senderId, m.senderName, true);
    });

    if (convMap.size === 0) {
      list.innerHTML = "<div class='empty-state' style='padding:20px;'><p>No conversations yet</p></div>";
      return;
    }

    const sorted = [...convMap.values()].sort((a, b) => b.lastTime.localeCompare(a.lastTime));
    list.innerHTML = "";
    sorted.forEach(conv => {
      const item = document.createElement("div");
      item.className = "conv-item" + (conv.uid === activeChatUid ? " active" : "");
      item.dataset.uid  = conv.uid;
      item.dataset.name = conv.name;
      item.innerHTML = `
        <h4>${escHtml(conv.name)}${conv.unread ? '<span class="unread-dot"></span>' : ""}</h4>
        <p>${escHtml(conv.lastMsg || "")}</p>
      `;
      item.addEventListener("click", () => openChat(conv.uid, conv.name));
      list.appendChild(item);
    });
  } catch (err) {
    console.error("loadConversations error:", err);
    list.innerHTML = "<div class='empty-state' style='padding:20px;'><p>Error loading conversations</p></div>";
  }
}

function openChat(uid, name) {
  activeChatUid  = uid;
  activeChatName = name;

  // Update sidebar active state
  document.querySelectorAll(".conv-item").forEach(el => {
    el.classList.toggle("active", el.dataset.uid === uid);
  });

  document.getElementById("chat-placeholder").style.display = "none";
  const activeChat = document.getElementById("active-chat");
  activeChat.style.display = "flex";
  document.getElementById("chat-with-label").textContent = `Chatting with ${name}`;
  document.getElementById("chat-input").focus();

  // Unsubscribe previous listener
  if (unsubChat) unsubChat();

  const messagesArea = document.getElementById("chat-messages-area");
  messagesArea.innerHTML = "";

  // Real-time listener — filter client-side to avoid composite index requirement
  const q = query(
    collection(db, "messages"),
    where("senderId", "in", [currentUser.uid, uid]),
    orderBy("createdAt", "asc")
  );

  unsubChat = onSnapshot(q, snap => {
    messagesArea.innerHTML = "";
    snap.docs.forEach(d => {
      const m = d.data();
      // Only show messages between these two users
      const isRelevant =
        (m.senderId === currentUser.uid && m.recipientId === uid) ||
        (m.senderId === uid && m.recipientId === currentUser.uid);
      if (!isRelevant) return;

      const bubble = document.createElement("div");
      bubble.className = "msg-bubble " + (m.senderId === currentUser.uid ? "sent" : "received");
      const time = m.createdAt ? new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
      bubble.innerHTML = `
        <div>${escHtml(m.message)}</div>
        <div class="msg-meta">${m.senderId === currentUser.uid ? "You" : escHtml(m.senderName)} · ${time}</div>
      `;
      messagesArea.appendChild(bubble);

      // Mark as read if received and unread
      if (m.senderId === uid && !m.read) {
        updateDoc(doc(db, "messages", d.id), { read: true }).catch(() => {});
      }
    });
    messagesArea.scrollTop = messagesArea.scrollHeight;
  }, err => console.error("Chat listener error:", err));
}

async function sendChatMessage() {
  const input = document.getElementById("chat-input");
  const message = input.value.trim();
  if (!message || !activeChatUid) return;

  input.value = "";
  try {
    await addDoc(collection(db, "messages"), {
      senderId:    currentUser.uid,
      senderName:  currentName,
      senderRole:  currentRole,
      recipientId: activeChatUid,
      message:     message,
      read:        false,
      createdAt:   new Date().toISOString()
    });
    loadConversations(); // refresh sidebar
  } catch (err) {
    console.error("Send message error:", err);
    alert("Failed to send message: " + err.message);
  }
}

// ── FORUMS ─────────────────────────────────────────────────────────────────
function setupForums() {
  document.getElementById("create-forum-btn").addEventListener("click", createForum);
  document.getElementById("back-to-forums-btn").addEventListener("click", () => {
    if (unsubForum) { unsubForum(); unsubForum = null; }
    activeForumId = null;
    document.getElementById("forums-list-view").style.display = "block";
    document.getElementById("forum-thread-view").style.display = "none";
  });
  document.getElementById("forum-post-btn").addEventListener("click", postToForum);
  document.getElementById("forum-post-input").addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); postToForum(); }
  });
}

async function loadForums() {
  const list = document.getElementById("forums-list");
  list.innerHTML = "<p style='color:var(--text-light);font-size:13px;'>Loading...</p>";
  try {
    const snap = await getDocs(query(collection(db, "forums"), orderBy("createdAt", "desc")));
    if (snap.empty) {
      list.innerHTML = "<div class='empty-state'><p>No forums yet. Create one!</p></div>";
      return;
    }
    list.innerHTML = "";
    snap.docs.forEach(d => {
      const f = d.data();
      const card = document.createElement("div");
      card.className = "forum-card";
      card.innerHTML = `
        <h4>${escHtml(f.name)}</h4>
        <p>${escHtml(f.description || "")}</p>
        <p style="font-size:11px;opacity:0.6;">👥 ${(f.members || []).length} members · Created by ${escHtml(f.creatorName || "")}</p>
        <button class="btn" style="margin-top:10px;width:auto;padding:8px 18px;" data-fid="${d.id}" data-fname="${escHtml(f.name)}">Open Forum</button>
      `;
      card.querySelector("button").addEventListener("click", () => openForum(d.id, f.name));
      list.appendChild(card);
    });
  } catch (err) {
    console.error("loadForums error:", err);
    list.innerHTML = "<div class='empty-state'><p>Error loading forums</p></div>";
  }
}

async function createForum() {
  const name = prompt("Forum name:");
  if (!name?.trim()) return;
  const description = prompt("Forum description (optional):") || "";
  try {
    await addDoc(collection(db, "forums"), {
      name: name.trim(),
      description: description.trim(),
      type: "general",
      createdBy: currentUser.uid,
      creatorName: currentName,
      members: [currentUser.uid],
      createdAt: new Date().toISOString(),
      status: "active"
    });
    loadForums();
  } catch (err) {
    alert("Error creating forum: " + err.message);
  }
}

function openForum(forumId, forumName) {
  activeForumId = forumId;
  document.getElementById("forums-list-view").style.display = "none";
  document.getElementById("forum-thread-view").style.display = "block";
  document.getElementById("forum-thread-title").textContent = forumName;
  document.getElementById("forum-post-input").value = "";

  // Join forum silently
  getDoc(doc(db, "forums", forumId)).then(snap => {
    if (!snap.exists()) return;
    const members = snap.data().members || [];
    if (!members.includes(currentUser.uid)) {
      updateDoc(doc(db, "forums", forumId), { members: [...members, currentUser.uid] }).catch(() => {});
    }
  });

  if (unsubForum) unsubForum();
  const postsArea = document.getElementById("forum-posts-area");
  postsArea.innerHTML = "";

  const q = query(
    collection(db, "forum_posts"),
    where("forumId", "==", forumId),
    orderBy("createdAt", "asc")
  );

  unsubForum = onSnapshot(q, snap => {
    postsArea.innerHTML = "";
    if (snap.empty) {
      postsArea.innerHTML = "<div class='empty-state'><p>No posts yet. Be the first!</p></div>";
      return;
    }
    snap.docs.forEach(d => {
      const p = d.data();
      const post = document.createElement("div");
      post.className = "forum-post";
      const time = p.createdAt ? new Date(p.createdAt).toLocaleString() : "";
      post.innerHTML = `
        <div class="post-author">${escHtml(p.userName)} <span style="opacity:0.6;">(${p.userRole})</span></div>
        <div class="post-content">${escHtml(p.content)}</div>
        <div class="post-time">${time}</div>
      `;
      postsArea.appendChild(post);
    });
    postsArea.scrollTop = postsArea.scrollHeight;
  }, err => console.error("Forum listener error:", err));
}

async function postToForum() {
  const input = document.getElementById("forum-post-input");
  const content = input.value.trim();
  if (!content || !activeForumId) return;
  input.value = "";
  try {
    await addDoc(collection(db, "forum_posts"), {
      forumId:  activeForumId,
      userId:   currentUser.uid,
      userName: currentName,
      userRole: currentRole,
      content:  content,
      createdAt: new Date().toISOString()
    });
  } catch (err) {
    console.error("Post error:", err);
    alert("Failed to post: " + err.message);
  }
}

// ── NOTIFICATIONS ──────────────────────────────────────────────────────────
function setupNotifications() {
  document.getElementById("mark-all-read-btn").addEventListener("click", markAllNotificationsRead);
}

function startNotificationListener() {
  if (unsubNotif) unsubNotif();
  const q = query(
    collection(db, "notifications"),
    where("userId", "==", currentUser.uid),
    orderBy("createdAt", "desc")
  );
  unsubNotif = onSnapshot(q, snap => {
    const list = document.getElementById("notifications-list");
    if (snap.empty) {
      list.innerHTML = "<div class='empty-state'><p>No notifications</p></div>";
      return;
    }
    list.innerHTML = "";
    snap.docs.forEach(d => {
      const n = d.data();
      const item = document.createElement("div");
      item.className = "notif-item" + (!n.read ? " unread" : "");
      const time = n.createdAt ? new Date(n.createdAt).toLocaleString() : "";
      item.innerHTML = `
        <div class="notif-body">
          <h4>${escHtml(n.title)}</h4>
          <p>${escHtml(n.message)}</p>
        </div>
        <div class="notif-time">${time}</div>
      `;
      if (!n.read) {
        item.addEventListener("click", () => {
          updateDoc(doc(db, "notifications", d.id), { read: true }).catch(() => {});
        });
      }
      list.appendChild(item);
    });
  }, err => console.error("Notifications listener error:", err));
}

async function markAllNotificationsRead() {
  try {
    const snap = await getDocs(
      query(collection(db, "notifications"),
        where("userId", "==", currentUser.uid),
        where("read", "==", false))
    );
    await Promise.all(snap.docs.map(d => updateDoc(doc(db, "notifications", d.id), { read: true })));
  } catch (err) {
    console.error("Mark all read error:", err);
  }
}

// ── WEBINARS ───────────────────────────────────────────────────────────────
function setupWebinars() {
  document.getElementById("schedule-webinar-btn").addEventListener("click", scheduleWebinar);
}

async function loadWebinars() {
  const list = document.getElementById("webinars-list");
  list.innerHTML = "<p style='color:var(--text-light);font-size:13px;'>Loading...</p>";
  try {
    const snap = await getDocs(query(collection(db, "webinars"), orderBy("date", "asc")));
    if (snap.empty) {
      list.innerHTML = "<div class='empty-state'><p>No webinars scheduled</p></div>";
      return;
    }
    list.innerHTML = "";
    snap.docs.forEach(d => {
      const w = d.data();
      const card = document.createElement("div");
      card.className = "webinar-card";
      const isRegistered = (w.attendees || []).includes(currentUser.uid);
      card.innerHTML = `
        <h4>${escHtml(w.title)}</h4>
        <p>${escHtml(w.description || "")}</p>
        <p>📅 ${w.date} at ${w.time}</p>
        <p>👥 ${(w.attendees || []).length} registered</p>
        <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">
          <a href="${escHtml(w.link)}" target="_blank" rel="noopener" class="btn btn-secondary" style="width:auto;padding:8px 16px;text-decoration:none;">Join Link</a>
          ${!isRegistered
            ? `<button class="btn btn-success" style="width:auto;padding:8px 16px;" onclick="registerWebinar('${d.id}')">Register</button>`
            : `<span style="font-size:12px;color:var(--primary);padding:8px 0;">✅ Registered</span>`
          }
        </div>
      `;
      list.appendChild(card);
    });
  } catch (err) {
    console.error("loadWebinars error:", err);
    list.innerHTML = "<div class='empty-state'><p>Error loading webinars</p></div>";
  }
}

async function scheduleWebinar() {
  const title       = document.getElementById("webinar-title").value.trim();
  const description = document.getElementById("webinar-description").value.trim();
  const date        = document.getElementById("webinar-date").value;
  const time        = document.getElementById("webinar-time").value;
  const link        = document.getElementById("webinar-link").value.trim();
  const msg         = document.getElementById("webinar-msg");

  if (!title || !date || !time || !link) {
    msg.textContent = "Title, date, time and link are required.";
    msg.style.color = "var(--accent)";
    return;
  }
  try {
    new URL(link);
  } catch {
    msg.textContent = "Meeting link must be a valid URL.";
    msg.style.color = "var(--accent)";
    return;
  }

  msg.textContent = "Scheduling...";
  msg.style.color = "var(--text-light)";

  try {
    await addDoc(collection(db, "webinars"), {
      trainerId:   currentUser.uid,
      trainerName: currentName,
      title, description, date, time, link,
      attendees:  [],
      createdAt:  new Date().toISOString(),
      status:     "scheduled"
    });
    document.getElementById("webinar-title").value       = "";
    document.getElementById("webinar-description").value = "";
    document.getElementById("webinar-date").value        = "";
    document.getElementById("webinar-time").value        = "";
    document.getElementById("webinar-link").value        = "";
    msg.textContent = "✅ Webinar scheduled!";
    msg.style.color = "var(--primary)";
    setTimeout(() => { msg.textContent = ""; }, 3000);
    loadWebinars();
  } catch (err) {
    msg.textContent = "Error: " + err.message;
    msg.style.color = "var(--accent)";
  }
}

window.registerWebinar = async (webinarId) => {
  try {
    const snap = await getDoc(doc(db, "webinars", webinarId));
    if (!snap.exists()) return;
    const attendees = snap.data().attendees || [];
    if (attendees.includes(currentUser.uid)) { alert("Already registered."); return; }
    await updateDoc(doc(db, "webinars", webinarId), { attendees: [...attendees, currentUser.uid] });
    loadWebinars();
  } catch (err) {
    alert("Error registering: " + err.message);
  }
};

// ── BROADCAST ──────────────────────────────────────────────────────────────
function setupBroadcast() {
  document.getElementById("send-broadcast-btn").addEventListener("click", sendBroadcast);
}

async function sendBroadcast() {
  const title   = document.getElementById("broadcast-title").value.trim();
  const message = document.getElementById("broadcast-message").value.trim();
  const msg     = document.getElementById("broadcast-msg");

  if (!title || !message) {
    msg.textContent = "Both title and message are required.";
    msg.style.color = "var(--accent)";
    return;
  }

  const btn = document.getElementById("send-broadcast-btn");
  btn.disabled = true;
  msg.textContent = "Sending...";
  msg.style.color = "var(--text-light)";

  try {
    const usersSnap = await getDocs(collection(db, "users"));
    const batch = [];
    usersSnap.forEach(d => {
      if (d.id === currentUser.uid) return;
      batch.push(addDoc(collection(db, "notifications"), {
        userId:    d.id,
        title:     `📢 ${title}`,
        message:   message,
        type:      "broadcast",
        read:      false,
        createdAt: new Date().toISOString(),
        sentBy:    currentUser.uid
      }));
    });
    await Promise.all(batch);
    document.getElementById("broadcast-title").value   = "";
    document.getElementById("broadcast-message").value = "";
    msg.textContent = `✅ Sent to ${batch.length} users.`;
    msg.style.color = "var(--primary)";
    setTimeout(() => { msg.textContent = ""; }, 4000);
  } catch (err) {
    msg.textContent = "Error: " + err.message;
    msg.style.color = "var(--accent)";
  } finally {
    btn.disabled = false;
  }
}

// ── Helpers ────────────────────────────────────────────────────────────────
function escHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
