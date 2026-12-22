const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const admin = require("firebase-admin");

const CAMPUS_LOCATION = "Daffodil Smart City, Birulia, Savar, Dhaka-1216";
const ORGANIZER_ID = "diu-academic-calendar";

const CALENDAR_EVENTS = [
  // === SPRING 2027 ===
  {
    id: "ac-2027-spring-01-advising-registration",
    semester: "Spring 2027",
    title: "Advising & Registration (Spring 2027)",
    start: "2027-01-09",
    end: "2027-01-16",
    dateLabel: "9 January - 16 January 2027",
  },
  {
    id: "ac-2027-spring-02-orientation-program",
    semester: "Spring 2027",
    title: "Orientation Program — Newly Admitted Students (Spring 2027)",
    start: "2027-01-11",
    end: "2027-01-11",
    dateLabel: "11 January 2027",
  },
  {
    id: "ac-2027-spring-03-classes-start",
    semester: "Spring 2027",
    title: "Classes Start (Spring 2027)",
    start: "2027-01-12",
    end: "2027-01-12",
    dateLabel: "12 January 2027",
  },
  {
    id: "ac-2027-spring-04-first-class-test",
    semester: "Spring 2027",
    title: "First Class Test (Spring 2027)",
    start: "2027-02-01",
    end: "2027-02-06",
    dateLabel: "01 February - 06 February 2027",
  },
  {
    id: "ac-2027-spring-05-industry-activities-1",
    semester: "Spring 2027",
    title: "Industry-Related Activities — Phase 1 (Spring 2027)",
    start: "2027-02-08",
    end: "2027-02-23",
    dateLabel: "08 February - 23 February 2027",
  },
  {
    id: "ac-2027-spring-06-second-class-test",
    semester: "Spring 2027",
    title: "Second Class Test (Spring 2027)",
    start: "2027-02-16",
    end: "2027-02-20",
    dateLabel: "16 February - 20 February 2027",
  },
  {
    id: "ac-2027-spring-07-mid-exam-week",
    semester: "Spring 2027",
    title: "Mid-Examination Week (Spring 2027)",
    start: "2027-03-01",
    end: "2027-03-07",
    dateLabel: "01 March - 07 March 2027",
  },
  {
    id: "ac-2027-spring-08-industry-activities-2",
    semester: "Spring 2027",
    title: "Industry-Related Activities — Phase 2 (Spring 2027)",
    start: "2027-03-20",
    end: "2027-04-10",
    dateLabel: "20 March - 10 April 2027",
  },
  {
    id: "ac-2027-spring-09-eid-ul-fitr-vacation",
    semester: "Spring 2027",
    title: "Eid-Ul-Fitr Vacation* (Spring 2027)",
    start: "2027-03-29",
    end: "2027-04-02",
    dateLabel: "29 March - 02 April 2027",
    note: "*Dependent on moon sighting.",
  },
  {
    id: "ac-2027-spring-10-third-class-test",
    semester: "Spring 2027",
    title: "Third Class Test (Spring 2027)",
    start: "2027-04-05",
    end: "2027-04-10",
    dateLabel: "05 April - 10 April 2027",
  },
  {
    id: "ac-2027-spring-11-final-examination",
    semester: "Spring 2027",
    title: "Final Examination (Spring 2027)",
    start: "2027-04-19",
    end: "2027-04-24",
    dateLabel: "19 April - 24 April 2027",
  },
  {
    id: "ac-2027-spring-12-grade-submission",
    semester: "Spring 2027",
    title: "Last Date of Grade Submission (Spring 2027)",
    start: "2027-04-27",
    end: "2027-04-27",
    dateLabel: "27 April 2027",
  },
  {
    id: "ac-2027-spring-13-results-publication",
    semester: "Spring 2027",
    title: "Publication of Semester Results (Spring 2027)",
    start: "2027-04-28",
    end: "2027-04-28",
    dateLabel: "28 April 2027",
  },
  {
    id: "ac-2027-spring-14-semester-break",
    semester: "Spring 2027",
    title: "Semester Break (Spring 2027)",
    start: "2027-04-28",
    end: "2027-04-30",
    dateLabel: "28 April - 30 April 2027",
  },
  {
    id: "ac-2027-spring-15-next-advising",
    semester: "Spring 2027",
    title: "Advising & Registration of Next Semester (Spring 2027)",
    start: "2027-05-03",
    end: "2027-05-12",
    dateLabel: "03 May - 12 May 2027",
  },
  {
    id: "ac-2027-spring-16-next-classes-start",
    semester: "Spring 2027",
    title: "Classes Start of Next Semester (Spring 2027)",
    start: "2027-05-07",
    end: "2027-05-07",
    dateLabel: "07 May 2027",
  },

  // === SUMMER 2027 ===
  {
    id: "ac-2027-summer-01-advising-registration",
    semester: "Summer 2027",
    title: "Advising & Registration (Summer 2027)",
    start: "2027-05-03",
    end: "2027-05-12",
    dateLabel: "03 May - 12 May 2027",
  },
  {
    id: "ac-2027-summer-02-orientation-program",
    semester: "Summer 2027",
    title: "Orientation Program — Newly Admitted Students (Summer 2027)",
    start: "2027-05-06",
    end: "2027-05-06",
    dateLabel: "06 May 2027",
  },
  {
    id: "ac-2027-summer-03-classes-start",
    semester: "Summer 2027",
    title: "Classes Start (Summer 2027)",
    start: "2027-05-07",
    end: "2027-05-07",
    dateLabel: "07 May 2027",
  },
  {
    id: "ac-2027-summer-04-first-class-test",
    semester: "Summer 2027",
    title: "First Class Test (Summer 2027)",
    start: "2027-06-01",
    end: "2027-06-04",
    dateLabel: "01 June - 04 June 2027",
  },
  {
    id: "ac-2027-summer-05-eid-ul-adha-vacation",
    semester: "Summer 2027",
    title: "Eid-Ul-Adha Vacation* (Summer 2027)",
    start: "2027-06-05",
    end: "2027-06-10",
    dateLabel: "05 June - 10 June 2027",
    note: "*Dependent on moon sighting.",
  },
  {
    id: "ac-2027-summer-06-industry-activities-1",
    semester: "Summer 2027",
    title: "Industry-Related Activities — Phase 1 (Summer 2027)",
    start: "2027-06-14",
    end: "2027-06-26",
    dateLabel: "14 June - 26 June 2027",
  },
  {
    id: "ac-2027-summer-07-second-class-test",
    semester: "Summer 2027",
    title: "Second Class Test (Summer 2027)",
    start: "2027-06-21",
    end: "2027-06-26",
    dateLabel: "21 June - 26 June 2027",
  },
  {
    id: "ac-2027-summer-08-mid-exam-week",
    semester: "Summer 2027",
    title: "Mid-Examination Week (Summer 2027)",
    start: "2027-06-28",
    end: "2027-07-04",
    dateLabel: "28 June - 04 July 2027",
  },
  {
    id: "ac-2027-summer-09-industry-activities-2",
    semester: "Summer 2027",
    title: "Industry-Related Activities — Phase 2 (Summer 2027)",
    start: "2027-07-22",
    end: "2027-07-31",
    dateLabel: "22 July - 31 July 2027",
  },
  {
    id: "ac-2027-summer-10-third-class-test",
    semester: "Summer 2027",
    title: "Third Class Test (Summer 2027)",
    start: "2027-08-02",
    end: "2027-08-07",
    dateLabel: "02 August - 07 August 2027",
  },
  {
    id: "ac-2027-summer-11-final-examination",
    semester: "Summer 2027",
    title: "Final Examination (Summer 2027)",
    start: "2027-08-24",
    end: "2027-08-31",
    dateLabel: "24 August - 31 August 2027",
  },
  {
    id: "ac-2027-summer-12-grade-submission",
    semester: "Summer 2027",
    title: "Last Date of Grade Submission (Summer 2027)",
    start: "2027-09-03",
    end: "2027-09-03",
    dateLabel: "03 September 2027",
  },
  {
    id: "ac-2027-summer-13-results-publication",
    semester: "Summer 2027",
    title: "Publication of Semester Results (Summer 2027)",
    start: "2027-09-04",
    end: "2027-09-04",
    dateLabel: "04 September 2027",
  },
  {
    id: "ac-2027-summer-14-semester-break",
    semester: "Summer 2027",
    title: "Semester Break (Summer 2027)",
    start: "2027-09-04",
    end: "2027-09-06",
    dateLabel: "04 September - 06 September 2027",
  },
  {
    id: "ac-2027-summer-15-next-advising",
    semester: "Summer 2027",
    title: "Advising & Registration of Next Semester (Summer 2027)",
    start: "2027-09-07",
    end: "2027-09-16",
    dateLabel: "07 September - 16 September 2027",
  },
  {
    id: "ac-2027-summer-16-next-classes-start",
    semester: "Summer 2027",
    title: "Classes Start of Next Semester (Summer 2027)",
    start: "2027-09-14",
    end: "2027-09-14",
    dateLabel: "14 September 2027",
  },

  // === FALL 2027 ===
  {
    id: "ac-2027-fall-01-advising-registration",
    semester: "Fall 2027",
    title: "Advising & Registration (Fall 2027)",
    start: "2027-09-07",
    end: "2027-09-16",
    dateLabel: "07 September - 16 September 2027",
  },
  {
    id: "ac-2027-fall-02-orientation-program",
    semester: "Fall 2027",
    title: "Orientation Program — Newly Admitted Students (Fall 2027)",
    start: "2027-09-13",
    end: "2027-09-13",
    dateLabel: "13 September 2027",
  },
  {
    id: "ac-2027-fall-03-classes-start",
    semester: "Fall 2027",
    title: "Classes Start (Fall 2027)",
    start: "2027-09-14",
    end: "2027-09-14",
    dateLabel: "14 September 2027",
  },
  {
    id: "ac-2027-fall-04-first-class-test",
    semester: "Fall 2027",
    title: "First Class Test (Fall 2027)",
    start: "2027-10-04",
    end: "2027-10-07",
    dateLabel: "04 October - 07 October 2027",
  },
  {
    id: "ac-2027-fall-05-second-class-test",
    semester: "Fall 2027",
    title: "Second Class Test (Fall 2027)",
    start: "2027-10-15",
    end: "2027-10-21",
    dateLabel: "15 October - 21 October 2027",
  },
  {
    id: "ac-2027-fall-06-industry-activities-1",
    semester: "Fall 2027",
    title: "Industry-Related Activities — Phase 1 (Fall 2027)",
    start: "2027-10-20",
    end: "2027-10-28",
    dateLabel: "20 October - 28 October 2027",
  },
  {
    id: "ac-2027-fall-07-mid-exam-week",
    semester: "Fall 2027",
    title: "Mid-Examination Week (Fall 2027)",
    start: "2027-10-29",
    end: "2027-11-04",
    dateLabel: "29 October - 04 November 2027",
  },
  {
    id: "ac-2027-fall-08-industry-activities-2",
    semester: "Fall 2027",
    title: "Industry-Related Activities — Phase 2 (Fall 2027)",
    start: "2027-11-08",
    end: "2027-11-16",
    dateLabel: "08 November - 16 November 2027",
  },
  {
    id: "ac-2027-fall-09-third-class-test",
    semester: "Fall 2027",
    title: "Third Class Test (Fall 2027)",
    start: "2027-12-01",
    end: "2027-12-07",
    dateLabel: "01 December - 07 December 2027",
  },
  {
    id: "ac-2027-fall-10-final-examination",
    semester: "Fall 2027",
    title: "Final Examination (Fall 2027)",
    start: "2027-12-17",
    end: "2027-12-24",
    dateLabel: "17 December - 24 December 2027",
  },
  {
    id: "ac-2027-fall-11-grade-submission",
    semester: "Fall 2027",
    title: "Last Date of Grade Submission (Fall 2027)",
    start: "2027-12-28",
    end: "2027-12-28",
    dateLabel: "28 December 2027",
  },
  {
    id: "ac-2027-fall-12-results-publication",
    semester: "Fall 2027",
    title: "Publication of Semester Results (Fall 2027)",
    start: "2027-12-29",
    end: "2027-12-29",
    dateLabel: "29 December 2027",
  },
  {
    id: "ac-2027-fall-13-semester-break",
    semester: "Fall 2027",
    title: "Semester Break (Fall 2027)",
    start: "2027-12-29",
    end: "2027-12-31",
    dateLabel: "29 December - 31 December 2027",
  },
  {
    id: "ac-2027-fall-14-next-advising",
    semester: "Fall 2027",
    title: "Advising & Registration of Next Semester (Fall 2027)",
    start: "2028-01-01",
    end: "2028-01-10",
    dateLabel: "01 January - 10 January 2028",
  },
  {
    id: "ac-2027-fall-15-next-classes-start",
    semester: "Fall 2027",
    title: "Classes Start of Next Semester (Fall 2027)",
    start: "2028-01-07",
    end: "2028-01-07",
    dateLabel: "07 January 2028",
  },
];

async function main() {
  const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH
    ? path.resolve(__dirname, process.env.FIREBASE_SERVICE_ACCOUNT_PATH)
    : path.join(__dirname, "serviceAccountKey.json");

  if (!fs.existsSync(serviceAccountPath)) {
    console.error(`Missing service account key at ${serviceAccountPath}`);
    process.exit(1);
  }

  const sa = JSON.parse(fs.readFileSync(serviceAccountPath, "utf8"));
  admin.initializeApp({
    credential: admin.credential.cert(sa),
    projectId: process.env.FIREBASE_PROJECT_ID || sa.project_id,
  });

  const db = admin.firestore();
  const batch = db.batch();

  for (const item of CALENDAR_EVENTS) {
    const startTs = admin.firestore.Timestamp.fromDate(
      new Date(`${item.start}T09:00:00+06:00`)
    );
    const endTs = admin.firestore.Timestamp.fromDate(
      new Date(`${item.end}T17:00:00+06:00`)
    );

    const descriptionParts = [
      `Official Daffodil International University (DIU) Academic Calendar — ${item.semester}.`,
      `Scheduled Date(s): ${item.dateLabel}.`,
      `Campus: ${CAMPUS_LOCATION}.`,
    ];
    if (item.note) descriptionParts.push(item.note);
    descriptionParts.push(
      "Note: The schedule may be subject to change based on demand or situational factors."
    );

    const ref = db.collection("events").doc(item.id);
    batch.set(ref, {
      title: item.title,
      description: descriptionParts.join("\n\n"),
      startingTime: startTs,
      endTime: endTs,
      location: CAMPUS_LOCATION,
      imageUrl: "",
      clubId: ORGANIZER_ID,
      approved: true,
      status: "approved",
      restricted: false,
      interestedUsers: [],
      lovedUsers: [],
      reactCount: 0,
      department: "All Departments",
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  }

  await batch.commit();
  console.log(`Seeded ${CALENDAR_EVENTS.length} Academic Calendar 2027 events.`);
}

main().catch((err) => {
  console.error("Failed to seed Academic Calendar 2027:", err);
  process.exit(1);
});
