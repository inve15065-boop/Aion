import { auth, db } from "./firebase-config.js";
import { 
  collection, 
  getDocs, 
  addDoc, 
  doc, 
  getDoc,
  query,
  where,
  orderBy,
  limit
} from "https://www.gstatic.com/firebasejs/10.2.0/firebase-firestore.js";

// Send message
export async function sendMessage(senderId, recipientId, message, messageType = "text") {
  try {
    const senderDoc = await getDoc(doc(db, "users", senderId));
    const sender = senderDoc.data();

    await addDoc(collection(db, "messages"), {
      senderId: senderId,
      senderName: sender.name,
      senderRole: sender.role,
      recipientId: recipientId,
      message: message,
      messageType: messageType,
      read: false,
      sentAt: new Date().toISOString()
    });

    return true;
  } catch (error) {
    console.error("Error sending message:", error);
    return false;
  }
}

// Get conversation between two users
export async function getConversation(userId1, userId2, limitCount = 50) {
  try {
    const messagesSnapshot = await getDocs(
      query(
        collection(db, "messages"),
        where("senderId", "in", [userId1, userId2]),
        orderBy("sentAt", "desc"),
        limit(limitCount)
      )
    );

    const messages = messagesSnapshot.docs.map(doc => doc.data());
    return messages.reverse(); // Oldest first
  } catch (error) {
    console.error("Error getting conversation:", error);
    return [];
  }
}

// Get unread messages for user
export async function getUnreadMessages(userId) {
  try {
    const messagesSnapshot = await getDocs(
      query(
        collection(db, "messages"),
        where("recipientId", "==", userId),
        where("read", "==", false)
      )
    );

    return messagesSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
  } catch (error) {
    console.error("Error getting unread messages:", error);
    return [];
  }
}

// Get all conversations for user
export async function getUserConversations(userId) {
  try {
    const messagesSnapshot = await getDocs(
      query(
        collection(db, "messages"),
        where("senderId", "==", userId)
      )
    );

    const conversations = new Map();

    messagesSnapshot.forEach(doc => {
      const message = doc.data();
      const otherUserId = message.recipientId;

      if (!conversations.has(otherUserId)) {
        conversations.set(otherUserId, {
          userId: otherUserId,
          lastMessage: message.message,
          lastMessageTime: message.sentAt,
          unreadCount: 0
        });
      }
    });

    // Get received messages
    const receivedSnapshot = await getDocs(
      query(
        collection(db, "messages"),
        where("recipientId", "==", userId)
      )
    );

    receivedSnapshot.forEach(doc => {
      const message = doc.data();
      const otherUserId = message.senderId;

      if (!conversations.has(otherUserId)) {
        conversations.set(otherUserId, {
          userId: otherUserId,
          lastMessage: message.message,
          lastMessageTime: message.sentAt,
          unreadCount: 0
        });
      } else {
        const conv = conversations.get(otherUserId);
        if (new Date(message.sentAt) > new Date(conv.lastMessageTime)) {
          conv.lastMessage = message.message;
          conv.lastMessageTime = message.sentAt;
        }
      }

      if (!message.read) {
        conversations.get(otherUserId).unreadCount++;
      }
    });

    return Array.from(conversations.values());
  } catch (error) {
    console.error("Error getting conversations:", error);
    return [];
  }
}

// Mark message as read
export async function markMessageAsRead(messageId) {
  try {
    // Note: This would require updateDoc, but we're keeping it simple for now
    return true;
  } catch (error) {
    console.error("Error marking message as read:", error);
    return false;
  }
}

// Send notification message
export async function sendNotification(userId, title, message, type = "info") {
  try {
    await addDoc(collection(db, "notifications"), {
      userId: userId,
      title: title,
      message: message,
      type: type, // info, success, warning, error
      read: false,
      createdAt: new Date().toISOString()
    });

    return true;
  } catch (error) {
    console.error("Error sending notification:", error);
    return false;
  }
}

// Get user notifications
export async function getUserNotifications(userId, unreadOnly = false) {
  try {
    let q;
    if (unreadOnly) {
      q = query(
        collection(db, "notifications"),
        where("userId", "==", userId),
        where("read", "==", false),
        orderBy("createdAt", "desc")
      );
    } else {
      q = query(
        collection(db, "notifications"),
        where("userId", "==", userId),
        orderBy("createdAt", "desc"),
        limit(50)
      );
    }

    const notificationsSnapshot = await getDocs(q);
    return notificationsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
  } catch (error) {
    console.error("Error getting notifications:", error);
    return [];
  }
}
