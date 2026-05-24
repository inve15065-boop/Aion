import { auth, db } from "./firebase-config.js";
import { collection, addDoc, getDocs, query, where, orderBy, onSnapshot, updateDoc, doc, getDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-firestore.js";

// Send message
export async function sendMessage(senderId, senderName, senderRole, recipientId, message) {
  try {
    await addDoc(collection(db, "messages"), {
      senderId, senderName, senderRole, recipientId, message,
      read: false, createdAt: new Date().toISOString()
    });
    return true;
  } catch (error) {
    console.error("Error sending message:", error);
    return false;
  }
}

// Get conversation between two users (real-time)
export function getConversationRealTime(userId1, userId2, callback) {
  const q = query(
    collection(db, "messages"),
    where("senderId", "in", [userId1, userId2]),
    orderBy("createdAt", "asc")
  );

  return onSnapshot(q, (snapshot) => {
    const messages = [];
    snapshot.forEach(doc => {
      const msg = doc.data();
      if ((msg.senderId === userId1 && msg.recipientId === userId2) || 
          (msg.senderId === userId2 && msg.recipientId === userId1)) {
        messages.push({ id: doc.id, ...msg });
      }
    });
    callback(messages);
  });
}

// Get unread messages count
export async function getUnreadCount(userId) {
  try {
    const snapshot = await getDocs(
      query(collection(db, "messages"), where("recipientId", "==", userId), where("read", "==", false))
    );
    return snapshot.size;
  } catch (error) {
    console.error("Error getting unread count:", error);
    return 0;
  }
}

// Mark message as read
export async function markAsRead(messageId) {
  try {
    await updateDoc(doc(db, "messages", messageId), { read: true });
    return true;
  } catch (error) {
    console.error("Error marking as read:", error);
    return false;
  }
}

// Get all conversations for user
export async function getUserConversations(userId) {
  try {
    const sentSnapshot = await getDocs(
      query(collection(db, "messages"), where("senderId", "==", userId))
    );
    const receivedSnapshot = await getDocs(
      query(collection(db, "messages"), where("recipientId", "==", userId))
    );
    
    const conversations = new Map();
    
    // Process sent messages
    sentSnapshot.forEach(doc => {
      const msg = doc.data();
      const otherUserId = msg.recipientId;
      if (!conversations.has(otherUserId)) {
        conversations.set(otherUserId, {
          userId: otherUserId,
          userName: msg.recipientId,
          userRole: "unknown",
          lastMessage: msg.message,
          lastMessageTime: msg.createdAt,
          unread: false
        });
      }
    });
    
    // Process received messages
    receivedSnapshot.forEach(doc => {
      const msg = doc.data();
      if (!conversations.has(msg.senderId)) {
        conversations.set(msg.senderId, {
          userId: msg.senderId,
          userName: msg.senderName,
          userRole: msg.senderRole,
          lastMessage: msg.message,
          lastMessageTime: msg.createdAt,
          unread: !msg.read
        });
      } else {
        // Update if this message is newer
        const existing = conversations.get(msg.senderId);
        if (msg.createdAt > existing.lastMessageTime) {
          existing.lastMessage = msg.message;
          existing.lastMessageTime = msg.createdAt;
          existing.unread = !msg.read;
        }
      }
    });
    
    return Array.from(conversations.values());
  } catch (error) {
    console.error("Error getting conversations:", error);
    return [];
  }
}

// Create forum/group
export async function createForum(name, description, type, createdBy, creatorRole, relatedId = null) {
  try {
    const forum = await addDoc(collection(db, "forums"), {
      name, description, type, // course, skill, grade, general
      createdBy, creatorRole, relatedId,
      members: [createdBy],
      createdAt: new Date().toISOString(),
      status: "active"
    });
    return forum.id;
  } catch (error) {
    console.error("Error creating forum:", error);
    return null;
  }
}

// Get forums
export async function getForums(type = null, relatedId = null) {
  try {
    let q;
    if (type && relatedId) {
      q = query(collection(db, "forums"), where("type", "==", type), where("relatedId", "==", relatedId));
    } else if (type) {
      q = query(collection(db, "forums"), where("type", "==", type));
    } else {
      q = query(collection(db, "forums"));
    }
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Error getting forums:", error);
    return [];
  }
}

// Join forum
export async function joinForum(forumId, userId) {
  try {
    const forumDoc = await getDoc(doc(db, "forums", forumId));
    const members = forumDoc.data().members || [];
    if (!members.includes(userId)) {
      members.push(userId);
      await updateDoc(doc(db, "forums", forumId), { members });
    }
    return true;
  } catch (error) {
    console.error("Error joining forum:", error);
    return false;
  }
}

// Post to forum
export async function postToForum(forumId, userId, userName, userRole, content) {
  try {
    await addDoc(collection(db, "forum_posts"), {
      forumId, userId, userName, userRole, content,
      likes: 0, createdAt: new Date().toISOString()
    });
    return true;
  } catch (error) {
    console.error("Error posting to forum:", error);
    return false;
  }
}

// Get forum posts (real-time)
export function getForumPostsRealTime(forumId, callback) {
  const q = query(
    collection(db, "forum_posts"),
    where("forumId", "==", forumId),
    orderBy("createdAt", "desc")
  );

  return onSnapshot(q, (snapshot) => {
    const posts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    callback(posts);
  });
}

// Send notification
export async function sendNotification(userId, title, message, type = "info") {
  try {
    await addDoc(collection(db, "notifications"), {
      userId, title, message, type, // info, success, warning, error
      read: false, createdAt: new Date().toISOString()
    });
    return true;
  } catch (error) {
    console.error("Error sending notification:", error);
    return false;
  }
}

// Get notifications (real-time)
export function getNotificationsRealTime(userId, callback) {
  const q = query(
    collection(db, "notifications"),
    where("userId", "==", userId),
    orderBy("createdAt", "desc")
  );

  return onSnapshot(q, (snapshot) => {
    const notifications = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    callback(notifications);
  });
}

// Broadcast message to all users
export async function broadcastMessage(senderId, senderName, title, message) {
  try {
    const usersSnapshot = await getDocs(collection(db, "users"));
    const batch = [];
    usersSnapshot.forEach(doc => {
      if (doc.id !== senderId) {
        batch.push(
          addDoc(collection(db, "notifications"), {
            userId: doc.id,
            title: `[BROADCAST] ${title}`,
            message,
            type: "info",
            read: false,
            createdAt: new Date().toISOString()
          })
        );
      }
    });
    await Promise.all(batch);
    return true;
  } catch (error) {
    console.error("Error broadcasting:", error);
    return false;
  }
}

// Mark notification as read
export async function markNotificationAsRead(notificationId) {
  try {
    await updateDoc(doc(db, "notifications", notificationId), { read: true });
    return true;
  } catch (error) {
    console.error("Error marking notification as read:", error);
    return false;
  }
}

// Schedule webinar
export async function scheduleWebinar(trainerId, title, description, date, time, link) {
  try {
    const webinar = await addDoc(collection(db, "webinars"), {
      trainerId, title, description, date, time, link,
      attendees: [], createdAt: new Date().toISOString(), status: "scheduled"
    });
    return webinar.id;
  } catch (error) {
    console.error("Error scheduling webinar:", error);
    return null;
  }
}

// Get webinars
export async function getWebinars(trainerId = null) {
  try {
    let q;
    if (trainerId) {
      q = query(collection(db, "webinars"), where("trainerId", "==", trainerId));
    } else {
      q = query(collection(db, "webinars"));
    }
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Error getting webinars:", error);
    return [];
  }
}

// Join webinar
export async function joinWebinar(webinarId, userId) {
  try {
    const webinarDoc = await getDoc(doc(db, "webinars", webinarId));
    const attendees = webinarDoc.data().attendees || [];
    if (!attendees.includes(userId)) {
      attendees.push(userId);
      await updateDoc(doc(db, "webinars", webinarId), { attendees });
    }
    return true;
  } catch (error) {
    console.error("Error joining webinar:", error);
    return false;
  }
}
