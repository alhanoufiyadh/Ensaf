import { db } from "../src/lib/db";
import { sendDeadlineReminders } from "../src/server/services/deadline-reminders";

sendDeadlineReminders()
  .then((count) => console.log(`Created ${count} deadline reminders.`))
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => db.$disconnect());
