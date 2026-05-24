import { auth, db } from "./firebase-config.js";
import { 
  collection, 
  getDocs, 
  addDoc, 
  doc, 
  getDoc,
  query,
  where,
  updateDoc
} from "https://www.gstatic.com/firebasejs/10.2.0/firebase-firestore.js";

// Badge definitions
const BADGES = {
  first_course: {
    name: "First Step",
    description: "Complete your first course",
    icon: "🎓",
    points: 10
  },
  three_courses: {
    name: "Course Master",
    description: "Complete 3 courses",
    icon: "📚",
    points: 50
  },
  five_courses: {
    name: "Learning Expert",
    description: "Complete 5 courses",
    icon: "🏆",
    points: 100
  },
  skill_master: {
    name: "Skill Master",
    description: "Learn 5 different skills",
    icon: "⭐",
    points: 75
  },
  perfect_score: {
    name: "Perfect Score",
    description: "Get 100% on an assessment",
    icon: "💯",
    points: 25
  },
  quick_learner: {
    name: "Quick Learner",
    description: "Complete a course in 7 days",
    icon: "⚡",
    points: 30
  },
  social_butterfly: {
    name: "Social Butterfly",
    description: "Send 10 messages",
    icon: "🦋",
    points: 20
  },
  job_ready: {
    name: "Job Ready",
    description: "Get hired through AionSkill",
    icon: "💼",
    points: 200
  }
};

// Award badge to student
export async function awardBadge(studentId, badgeId) {
  try {
    const badgeData = BADGES[badgeId];
    if (!badgeData) {
      console.error("Badge not found:", badgeId);
      return false;
    }

    // Check if student already has this badge
    const existingBadges = await getDocs(
      query(collection(db, "badges"), where("userId", "==", studentId), where("badgeId", "==", badgeId))
    );

    if (existingBadges.size > 0) {
      return false; // Already has this badge
    }

    // Award badge
    await addDoc(collection(db, "badges"), {
      userId: studentId,
      badgeId: badgeId,
      name: badgeData.name,
      description: badgeData.description,
      icon: badgeData.icon,
      points: badgeData.points,
      awardedAt: new Date().toISOString()
    });

    // Add points to student
    await addPoints(studentId, badgeData.points);

    return true;
  } catch (error) {
    console.error("Error awarding badge:", error);
    return false;
  }
}

// Add points to student
export async function addPoints(studentId, points) {
  try {
    const userDoc = await getDoc(doc(db, "users", studentId));
    const currentPoints = userDoc.data().points || 0;

    await updateDoc(doc(db, "users", studentId), {
      points: currentPoints + points
    });

    return true;
  } catch (error) {
    console.error("Error adding points:", error);
    return false;
  }
}

// Check and award badges based on student progress
export async function checkAndAwardBadges(studentId) {
  try {
    // Get student data
    const userDoc = await getDoc(doc(db, "users", studentId));
    const user = userDoc.data();

    // Get completed courses
    const completedCoursesSnapshot = await getDocs(
      query(collection(db, "enrollments"), where("userId", "==", studentId), where("progress", "==", 100))
    );
    const completedCourses = completedCoursesSnapshot.size;

    // Get unique skills
    const skillsSet = new Set();
    const enrollmentsSnapshot = await getDocs(
      query(collection(db, "enrollments"), where("userId", "==", studentId))
    );

    for (const enrollmentDoc of enrollmentsSnapshot.docs) {
      const enrollment = enrollmentDoc.data();
      const skillsSnapshot = await getDocs(
        query(collection(db, "skills"), where("courseId", "==", enrollment.courseId))
      );
      skillsSnapshot.forEach(skillDoc => {
        skillsSet.add(skillDoc.id);
      });
    }

    // Award badges based on progress
    if (completedCourses >= 1) {
      await awardBadge(studentId, "first_course");
    }
    if (completedCourses >= 3) {
      await awardBadge(studentId, "three_courses");
    }
    if (completedCourses >= 5) {
      await awardBadge(studentId, "five_courses");
    }
    if (skillsSet.size >= 5) {
      await awardBadge(studentId, "skill_master");
    }

  } catch (error) {
    console.error("Error checking badges:", error);
  }
}

// Get student badges
export async function getStudentBadges(studentId) {
  try {
    const badgesSnapshot = await getDocs(
      query(collection(db, "badges"), where("userId", "==", studentId))
    );

    return badgesSnapshot.docs.map(doc => doc.data());
  } catch (error) {
    console.error("Error getting badges:", error);
    return [];
  }
}

// Get student points
export async function getStudentPoints(studentId) {
  try {
    const userDoc = await getDoc(doc(db, "users", studentId));
    return userDoc.data().points || 0;
  } catch (error) {
    console.error("Error getting points:", error);
    return 0;
  }
}

// Get leaderboard
export async function getLeaderboard(limit = 10) {
  try {
    const usersSnapshot = await getDocs(
      query(collection(db, "users"), where("role", "==", "student"))
    );

    const leaderboard = [];
    for (const userDoc of usersSnapshot.docs) {
      const user = userDoc.data();
      leaderboard.push({
        name: user.name,
        points: user.points || 0,
        email: user.email
      });
    }

    // Sort by points descending
    leaderboard.sort((a, b) => b.points - a.points);

    return leaderboard.slice(0, limit);
  } catch (error) {
    console.error("Error getting leaderboard:", error);
    return [];
  }
}
