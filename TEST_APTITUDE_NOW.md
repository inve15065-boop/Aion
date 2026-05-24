# Test Aptitude System Now

## What Was Fixed
- Made `studentAptitudeUI` globally accessible via `window.studentAptitudeUI`
- Made `adminAptitudeUI` globally accessible via `window.adminAptitudeUI`
- Deployed to Firebase

## Test Steps

### Step 1: Go to Student Dashboard
```
URL: https://aionskill.web.app/dashboard/student.html
```

### Step 2: Login as Student
- Use your student account credentials

### Step 3: Click "🎯 Aptitude Exam" in Sidebar
- Should show the aptitude section
- Should see 4 buttons:
  - Natural Stream (blue)
  - Social Stream (blue)
  - Exam History (white)
  - Leaderboard (white)

### Step 4: Click "Natural Stream" Button
- Should show 4 subjects:
  - Mathematics
  - Physics
  - Biology
  - Chemistry

### Step 5: Click "Mathematics"
- Should show 15 questions
- Each question should have:
  - Question text
  - 4 options (A, B, C, D)
  - 1-minute timer
  - Progress bar

### Step 6: Answer Questions
- Click an option
- Click "Next"
- Timer should reset
- Next question should appear

### Step 7: Submit Exam
- After 15 questions, click "Submit"
- Should show results with:
  - Score (e.g., 30/30)
  - Percentage (e.g., 100%)
  - Pass/Fail status

## If Buttons Still Don't Work

### Check 1: Open Browser Console (F12)
- Look for errors
- Copy exact error message

### Check 2: Check if studentAptitudeUI Exists
- In console, type: `window.studentAptitudeUI`
- Should show the UI object, not undefined

### Check 3: Check Firestore Permissions
- Error: "Missing or insufficient permissions"
- Solution: Set custom claims in Firebase Console
  - Go to: https://console.firebase.google.com/project/aionskill/authentication/users
  - Click on student user
  - Edit custom claims
  - Paste: `{"student": true}`
  - Save
  - User logs out and back in

## Expected Result

✅ Buttons work when clicked
✅ Questions display
✅ Timer works
✅ Can submit exam
✅ Results show

## If Still Not Working

Tell me the exact error from the console and I'll fix it.
