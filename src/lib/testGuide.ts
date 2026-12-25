/* Plain-language, step-by-step instructions for doing every Baseline test by hand (the default way since Dec 25).
   Written so a player alone at home can follow them without a coach. The test definitions and scales stay in tests.ts. */

export interface TestGuide {
  /** What to have ready. */
  need: string[];
  /** Numbered steps, one action each. */
  steps: string[];
  /** One tip that makes it easier or more accurate. */
  tip?: string;
  /** What each option on the scale looks like (same order as the scale, Painful first). */
  looks?: string[];
  /** The self-timer photo helps the player see a position they can't see themselves. */
  photo?: { where: string; when: string };
  /** Picture in public/tests. */
  img: string;
}

const PAIN = "It hurts: stop and pick this. Sébastien will adapt.";

export const GUIDE: Record<string, TestGuide> = {
  /* ---------------- Mobility ---------------- */
  dorsi: {
    img: "dorsi", need: ["A wall", "A tape measure"],
    steps: [
      "Face the wall. Put the foot you're testing in front, big toe pointing at the wall.",
      "Bend the front knee forward until it touches the wall. Keep that heel flat on the floor.",
      "Easy? Slide the foot back a little and try again. Keep going until the knee only just touches with the heel still down.",
      "Measure along the floor from the wall to the tip of your big toe. Then do the other foot.",
    ],
    tip: "Not sure your heel stays down? Slide a sheet of paper under it: if the paper pulls out easily, the heel lifted.",
  },
  ankflex: {
    img: "ankflex", need: ["A mat or carpet"],
    steps: ["Kneel down with the tops of your feet flat on the floor.", "Sit back slowly onto your heels.", "Pick how it feels."],
    looks: [PAIN, "You can't sit all the way back, or it's very uncomfortable.", "You can sit back, but you feel a strong stretch on top of the feet.", "You sit back easily and could stay there."],
  },
  hipint: {
    img: "hipint", need: ["A mat"],
    steps: [
      "Lie on your back. Lift one leg so the hip and the knee are both bent at 90°: thigh straight up, shin flat like a table top.",
      "Keep the knee exactly where it is. Let the foot swing out, away from the other leg, as far as it goes.",
      "Look at your shin: how far did it turn? Then do the other leg.",
    ],
    tip: "45° = your shin points diagonally, halfway between straight ahead and flat out to the side.",
    looks: [PAIN, "The foot barely moves out: less than a quarter of the way to the side.", "The shin turns, but not quite to the diagonal.", "The shin goes past the diagonal."],
    photo: { where: "Phone on a chair at your feet, looking at you.", when: "Get in position, hold it when the timer ends." },
  },
  hipext: {
    img: "hipext", need: ["A mat"],
    steps: [
      "Same start: on your back, hip and knee bent at 90°, shin flat like a table top.",
      "Keep the knee still. Let the foot swing in, across toward the other leg, as far as it goes.",
      "How far did the shin turn? Then do the other leg.",
    ],
    tip: "45° = your shin points diagonally, halfway between straight ahead and flat across.",
    looks: [PAIN, "The foot barely moves in: less than a quarter of the way.", "The shin turns, but not quite to the diagonal.", "The shin goes past the diagonal."],
    photo: { where: "Phone on a chair at your feet, looking at you.", when: "Get in position, hold it when the timer ends." },
  },
  hams: {
    img: "hams", need: ["A mat"],
    steps: [
      "Lie on your back, both legs straight.",
      "Lift one leg as high as you can, knee locked straight. The other leg stays flat on the floor.",
      "How high does it go? Then do the other leg.",
    ],
    tip: "45° = halfway between the floor and straight up. 80° and more = almost straight up.",
    looks: [PAIN, "Less than halfway up.", "Past halfway, but not straight up.", "Almost or fully straight up."],
    photo: { where: "Phone on the floor 2 m to your side, whole body in the picture.", when: "Lift the leg and hold it up when the timer ends." },
  },
  lowback: {
    img: "lowback", need: ["A mat"],
    steps: [
      "Lie face down, hands under your shoulders.",
      "Push up onto your elbows. Your hips stay on the floor.",
      "If that's OK, push up onto straight arms, hips still on the floor.",
    ],
    looks: [PAIN, "Elbows only, and it's hard.", "You get onto your hands, but it's hard or the hips lift.", "Onto straight arms easily, hips down."],
  },
  adduct: {
    img: "adduct", need: ["A wall", "A mat"],
    steps: [
      "Sit with your bottom and back against the wall, legs straight in front of you.",
      "Open your legs as wide as you can, knees straight. Hold 30 seconds.",
      "Look at the angle between your legs.",
    ],
    tip: "90° = your legs make an L (a square corner). 110° = a bit wider than that.",
    looks: [PAIN, "Narrower than an L.", "About an L, up to a bit wider.", "Clearly wider than an L."],
    photo: { where: "Phone on a chair in front of you, tilted down so both legs are in the picture.", when: "Open your legs and hold when the timer ends." },
  },
  rot: {
    img: "rot", need: ["A chair or bench", "A stick or broom"],
    steps: [
      "Sit on the edge of the chair, feet and knees together.",
      "Hold the stick across the front of your shoulders.",
      "Turn your shoulders to one side as far as you can, knees still pointing forward. Hold 20 seconds. Then the other side.",
    ],
    tip: "90° = the stick points straight ahead (it started across you). 45° = the stick is diagonal.",
    looks: [PAIN, "Less than diagonal.", "Past diagonal, but well short of straight ahead.", "Almost straight ahead or more."],
  },
  shoulders: {
    img: "shoulders", need: ["A friend, or your phone's timer photo"],
    steps: [
      "Stand up. Reach your right hand over your right shoulder, down your back.",
      "Reach your left hand behind your lower back, up toward the other one.",
      "Try to touch your fingers. Then switch: left hand over the left shoulder.",
    ],
    tip: "You can't see your back: take a timer photo below, or ask someone to look.",
    looks: [PAIN, "Your fingers don't meet.", "Your fingertips touch.", "Your fingers overlap or you can grab them."],
    photo: { where: "Phone on a chair behind you at chest height, back to the camera.", when: "Reach for your fingers and hold when the timer ends." },
  },
  cuff: {
    img: "cuff", need: ["A mat"],
    steps: [
      "Lie on your side, bottom arm out in front at shoulder height, elbow bent at 90° (forearm pointing up).",
      "Keep the shoulder on the floor. Let the forearm rotate down toward the floor in front of you.",
      "How far does it go? Then the other side.",
    ],
    looks: [PAIN, "The forearm stays well above the floor.", "It gets close to the floor.", "Your fingers touch the floor."],
    photo: { where: "Phone on the floor in front of you, about 1.5 m away.", when: "Rotate the forearm down and hold when the timer ends." },
  },
  lats: {
    img: "lats", need: ["A wall"],
    steps: [
      "Stand with your back, bottom and head against the wall, feet a small step away from it.",
      "Press your lower back to the wall.",
      "Raise both arms straight up and back toward the wall. Hold 15 seconds.",
    ],
    tip: "Compensating = your lower back comes off the wall, or your elbows bend, to get there.",
    looks: [PAIN, "Your thumbs don't reach the wall, even when you cheat.", "Thumbs touch, but only if your back arches or your elbows bend.", "Thumbs touch with straight arms and your lower back on the wall."],
    photo: { where: "Phone 2 m to your side, whole body in the picture.", when: "Arms up and hold when the timer ends." },
  },
  post: {
    img: "post", need: ["Nothing"],
    steps: ["Stand with your feet together, knees straight.", "Bend forward slowly and let your hands reach down as far as they go. Hold 15 seconds.", "Where do your fingertips reach?"],
    looks: ["Painful, or only to your knees.", "Halfway down your shins.", "Your ankles or the top of your feet.", "Your fingers touch the floor."],
    photo: { where: "Phone on the floor 2 m to your side, whole body in the picture.", when: "Bend down and hold when the timer ends." },
  },
  squat_heel: {
    img: "squat", need: ["A stick or broom"],
    steps: [
      "Feet shoulder-width, toes slightly out. Hold the stick overhead, arms straight.",
      "Squat down slowly, as deep as you can, keeping the stick overhead.",
      "Do your heels stay on the floor, or do you fall back?",
    ],
    looks: [PAIN, "Your heels lift or you fall back before half way down.", "You get close to the bottom before the heels lift.", "All the way down, heels flat, no falling back."],
    photo: { where: "Phone on the floor 2 m to your side, whole body and the stick in the picture.", when: "Squat down and hold the bottom when the timer ends." },
  },
  squat_stick: {
    img: "squat", need: ["A stick or broom"],
    steps: ["Same deep squat, stick overhead.", "Does the stick stay in line with your back, or do your arms and shoulders tip forward?"],
    looks: [PAIN, "The stick tips forward early.", "It tips forward near the bottom.", "It stays in line all the way down."],
    photo: { where: "Phone on the floor 2 m to your side, whole body and the stick in the picture.", when: "Squat down and hold the bottom when the timer ends." },
  },

  /* ---------------- Balance ---------------- */
  balopen: {
    img: "balopen", need: ["Socks", "The timer below (or a friend timing you)"],
    steps: [
      "Stand in socks, hands on your hips.",
      "Lift one foot and tap Start on the timer.",
      "Tap Stop when the foot touches down, the standing foot hops, or your hands leave your hips. Max 2 minutes.",
      "Do 3 tries on each leg: the timer keeps your best.",
    ],
    tip: "Look at a fixed point in front of you.",
  },
  balclosed: {
    img: "balclosed", need: ["Socks", "A friend timing you is easiest"],
    steps: [
      "Same as before, hands on hips, but with your eyes closed.",
      "Close your eyes, lift one foot, start the timer.",
      "Stop when the foot touches down, the standing foot hops, your hands leave your hips, or you open your eyes. Max 2 minutes.",
      "3 tries on each leg, keep the best.",
    ],
    tip: "Do it next to a wall or a chair, just in case.",
  },

  /* ---------------- Power ---------------- */
  jump1: {
    img: "jump1", need: ["A line on the floor", "A tape measure", "A coin or piece of tape to mark the landing"],
    steps: [
      "Toes just behind the line. Bend into a half squat and hold 2 seconds.",
      "Jump forward as far as you can (swing the arms) and land on both feet. Don't fall back.",
      "Put the coin at the back of your heel (the heel closest to the line).",
      "Measure from the line to the coin. 3 jumps, enter your best.",
    ],
    tip: "On a tennis court, the lines are perfect start lines.",
  },
  jump3: {
    img: "jump3", need: ["A line on the floor", "A tape measure", "About 8 m of space"],
    steps: [
      "Both feet on the line.",
      "Jump onto your right foot, then onto your left foot, then land on both feet.",
      "Mark the back of your heel closest to the line.",
      "Measure from the line to the mark. 3 tries, enter your best.",
    ],
  },
  legext: {
    img: "legext", need: ["A gym with a leg extension machine"],
    steps: [
      "Warm up: 20 easy reps, rest 30 seconds, then 15 reps a bit heavier, rest 1 minute.",
      "Pick a weight you think you can lift 10 times with good form. Do 10 slow, full reps.",
      "Could you have done 3 or more extra? Rest 2 minutes, add weight, try again.",
      "Enter the heaviest weight you lifted 10 times.",
    ],
    tip: "Full reps: legs all the way straight, then all the way back down, no swinging.",
  },
  legcurl: {
    img: "legcurl", need: ["A gym with a leg curl machine (seated or lying)"],
    steps: ["Warm up with a light weight.", "Find the heaviest weight you can curl 10 times with good form, resting 2 minutes between tries.", "Enter that weight."],
    tip: "Full reps, no lifting your hips off the seat.",
  },
  legpress: {
    img: "legpress", need: ["A gym with a leg press"],
    steps: ["Warm up with a light weight.", "Go down until your knees are at 90°, then push back up.", "Find the heaviest weight you can press 10 times, resting 2 minutes between tries. Enter it."],
  },
  chair: {
    img: "chair", need: ["A wall", "The timer below"],
    steps: [
      "Back and head against the wall. Slide down until your knees are at 90°, thighs level, like sitting on a chair.",
      "Tap Start on the timer.",
      "Hold without moving. Tap Stop when you have to come up. Max 4 minutes.",
    ],
    tip: "Knees above your ankles, not past your toes.",
  },
  plank: {
    img: "plank", need: ["A mat", "The timer below"],
    steps: [
      "On your forearms and toes, elbows under your shoulders.",
      "Shoulders, hips, knees and ankles in one straight line. Tap Start.",
      "Tap Stop when your hips drop or rise, or your knees touch the floor. Max 4 minutes.",
    ],
    tip: "Not sure you're straight? Take a timer photo of yourself first.",
    photo: { where: "Phone on the floor 2 m to your side.", when: "Get in your plank and hold when the timer ends." },
  },
  rowing: {
    img: "rowing", need: ["A gym with a seated row"],
    steps: ["Warm up with a light weight.", "Sit tall, arms straight to start, pull the handle to your stomach, back still.", "Find the heaviest weight you can pull 10 times, resting 2 minutes between tries. Enter it."],
    tip: "No leaning back to pull: the back stays still.",
  },
  bench: {
    img: "bench", need: ["A barbell bench or a seated chest press machine"],
    steps: ["Warm up with a light weight.", "Lower to the chest, push back to straight arms.", "Find the heaviest weight you can push 10 times, resting 2 minutes between tries. Enter it."],
    tip: "Use a spotter on the barbell bench.",
  },

  /* ---------------- Speed ---------------- */
  shuttle: {
    img: "shuttle", need: ["A tennis court", "A friend with the timer (or the timer below)"],
    steps: [
      "Stand in the doubles alley, facing the net.",
      "Start when you're ready (the timer starts on your first move): do the 5 sprints between the alley and the service line, facing the net, as in the picture.",
      "The 5th is a straight sprint: stop the timer at the end of it.",
      "3 tries with a minute's rest. Enter your best time.",
    ],
    tip: "A friend timing you is more accurate than timing yourself.",
  },
  star: {
    img: "star", need: ["A tennis court", "A friend with the timer (or the timer below)"],
    steps: [
      "Start in the middle of the baseline.",
      "Sprint to corner 1 and back, 2 and back, 3 and back (running backwards), 4 and back, then 5 and sprint back to the middle.",
      "Stop the timer when you're back in the middle.",
      "3 tries with a minute's rest. Enter your best time.",
    ],
  },

  /* ---------------- Cardio ---------------- */
  interval: {
    img: "interval", need: ["A tennis court", "A stopwatch or a friend calling time"],
    steps: [
      "Start on a baseline. Run to the other baseline and back, twice (4 lengths), in 20 seconds.",
      "Rest 20 seconds. Go again.",
      "Keep going until you can't make the 4 lengths in 20 seconds.",
      "Enter how many reps you completed on time.",
    ],
    tip: "Pace: about 5 seconds per length.",
  },
  tread_speed: {
    img: "treadmill", need: ["A treadmill set to 2% incline"],
    steps: [
      "Start at 8 km/h (5 mph). Run 1 minute.",
      "Rest 30 seconds, then go 1 km/h faster (about 0.6 mph) for 1 minute.",
      "Keep adding 1 km/h each stage until you can't finish the minute.",
      "Enter the last speed you finished a full minute at.",
    ],
    tip: "The voice guide below runs the stages for you.",
  },
};
