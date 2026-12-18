export type TopicId = "diabetes" | "thyroid" | "weight" | "pcos" | "bone" | "other";
export type VisitType = "clinic" | "video";
export type AppointmentStatus = "pending" | "confirmed" | "completed" | "cancelled";

export type Lang = "en" | "ka";
type Text = { en: string; ka: string };

export type Topic = {
  id: TopicId;
  title: Text;
  hint: Text;
  prepare: Text[];
};

export const TOPICS: Topic[] = [
  {
    id: "diabetes",
    title: { en: "Diabetes & blood sugar", ka: "დიაბეტი და სისხლში შაქარი" },
    hint: { en: "Type 1, type 2, prediabetes, insulin", ka: "1-ლი და მე-2 ტიპი, პრედიაბეტი, ინსულინი" },
    prepare: [
      { en: "Your latest HbA1c and glucose results", ka: "ბოლო HbA1c და გლუკოზის ანალიზები" },
      { en: "Glucose meter or sensor readings", ka: "გლუკომეტრის ან სენსორის ჩანაწერები" },
    ],
  },
  {
    id: "thyroid",
    title: { en: "Thyroid", ka: "ფარისებრი ჯირკვალი" },
    hint: { en: "Hypo- or hyperthyroidism, nodules", ka: "ჰიპო- ან ჰიპერთირეოზი, კვანძები" },
    prepare: [
      { en: "Recent TSH and T4 results", ka: "ბოლო TSH და T4 ანალიზები" },
      { en: "Any thyroid ultrasound reports", ka: "ფარისებრი ჯირკვლის ექოსკოპიის დასკვნები" },
    ],
  },
  {
    id: "weight",
    title: { en: "Weight & metabolism", ka: "წონა და მეტაბოლიზმი" },
    hint: { en: "Obesity care, GLP-1 medicines, Ozempic", ka: "სიმსუქნის მართვა, GLP-1 მედიკამენტები, ოზემპიკი" },
    prepare: [
      { en: "How your weight has changed over the years", ka: "როგორ იცვლებოდა თქვენი წონა წლების განმავლობაში" },
      { en: "A few days of meals in your Nutrition Diary", ka: "რამდენიმე დღის კვება თქვენს კვების დღიურში" },
    ],
  },
  {
    id: "pcos",
    title: { en: "PCOS & hormones", ka: "PCOS და ჰორმონები" },
    hint: { en: "Irregular cycles, acne, hair growth", ka: "არარეგულარული ციკლი, აკნე, თმის ზრდა" },
    prepare: [
      { en: "Dates of your last few periods", ka: "ბოლო რამდენიმე მენსტრუაციის თარიღები" },
      { en: "Any hormone test results", ka: "ჰორმონების ანალიზების შედეგები" },
    ],
  },
  {
    id: "bone",
    title: { en: "Bone health", ka: "ძვლების ჯანმრთელობა" },
    hint: { en: "Osteoporosis, vitamin D, calcium", ka: "ოსტეოპოროზი, ვიტამინი D, კალციუმი" },
    prepare: [
      { en: "Bone density (DEXA) reports", ka: "ძვლის სიმკვრივის (DEXA) დასკვნები" },
      { en: "Vitamin D and calcium results", ka: "ვიტამინი D-სა და კალციუმის ანალიზები" },
    ],
  },
  {
    id: "other",
    title: { en: "Something else", ka: "სხვა" },
    hint: { en: "Adrenal, pituitary or not sure yet", ka: "თირკმელზედა, ჰიპოფიზი ან ჯერ არ ვიცი" },
    prepare: [{ en: "Any recent lab results", ka: "ბოლო ანალიზების შედეგები" }],
  },
];

export const COMMON_PREP: Text[] = [
  { en: "A list of the medicines and supplements you take", ka: "თქვენ მიერ მიღებული მედიკამენტებისა და დანამატების სია" },
  { en: "The questions you want to ask", ka: "კითხვები, რომელთა დასმაც გსურთ" },
];

export const VISIT_PREP: Record<VisitType, Text> = {
  clinic: { en: "Arrive 10 minutes early and bring an ID", ka: "მობრძანდით 10 წუთით ადრე, თან იქონიეთ პირადობა" },
  video: { en: "Find a quiet spot and test your camera and sound", ka: "აირჩიეთ წყნარი ადგილი და შეამოწმეთ კამერა და ხმა" },
};

export const REASON_CHIPS: Text[] = [
  { en: "First visit", ka: "პირველი ვიზიტი" },
  { en: "Follow-up", ka: "განმეორებითი ვიზიტი" },
  { en: "Review my lab results", ka: "ანალიზების განხილვა" },
  { en: "Question about my medicine", ka: "კითხვა მედიკამენტზე" },
  { en: "Second opinion", ka: "მეორე აზრი" },
];

export const STATUS_TEXT: Record<AppointmentStatus, Text> = {
  pending: { en: "Waiting for confirmation", ka: "ელოდება დადასტურებას" },
  confirmed: { en: "Confirmed", ka: "დადასტურებულია" },
  completed: { en: "Completed", ka: "დასრულებულია" },
  cancelled: { en: "Cancelled", ka: "გაუქმებულია" },
};

export const topicById = (id: string | undefined) =>
  TOPICS.find((topic) => topic.id === id) ?? TOPICS[TOPICS.length - 1];

export type Slot = { time: string; available: boolean };
export type CalendarDay = { date: string; total: number; available: number };

export type Appointment = {
  id: number;
  name: string;
  surname: string;
  email: string;
  phoneNumber: string;
  reason: string;
  date: string;
  time: string;
  topic: TopicId;
  visitType: VisitType;
  status: AppointmentStatus;
  createdAtUtc: string;
};

const pad = (value: number) => String(value).padStart(2, "0");

export const toIsoDate = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const parseIsoDate = (value: string) => {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const monthKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;

export const MONTHS: Record<Lang, string[]> = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  ka: ["იანვარი", "თებერვალი", "მარტი", "აპრილი", "მაისი", "ივნისი", "ივლისი", "აგვისტო", "სექტემბერი", "ოქტომბერი", "ნოემბერი", "დეკემბერი"],
};

export const WEEKDAYS: Record<Lang, string[]> = {
  en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  ka: ["ორშ", "სამ", "ოთხ", "ხუთ", "პარ", "შაბ", "კვი"],
};

const LONG_WEEKDAYS: Record<Lang, string[]> = {
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  ka: ["კვირა", "ორშაბათი", "სამშაბათი", "ოთხშაბათი", "ხუთშაბათი", "პარასკევი", "შაბათი"],
};

export const formatLongDate = (value: string, lang: Lang) => {
  if (!value) return "";
  const date = parseIsoDate(value);
  const weekday = LONG_WEEKDAYS[lang][date.getDay()];
  return `${weekday}, ${date.getDate()} ${MONTHS[lang][date.getMonth()]}`;
};

export const monthGrid = (month: Date) => {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= days; day += 1) {
    cells.push(toIsoDate(new Date(month.getFullYear(), month.getMonth(), day)));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
};

export const appointmentRef = (id: number | null | undefined) =>
  id ? `EP-${String(id).padStart(4, "0")}` : "";

export const isUpcoming = (appointment: Pick<Appointment, "date" | "time">, now = new Date()) =>
  `${appointment.date}T${appointment.time}` >= `${toIsoDate(now)}T${pad(now.getHours())}:${pad(now.getMinutes())}`;

const icsEscape = (value: string) => value.replace(/[\\,;]/g, (match) => `\\${match}`).replace(/\n/g, "\\n");

export const downloadIcs = (details: {
  id: number | null;
  date: string;
  time: string;
  title: string;
  description: string;
  location: string;
}) => {
  const [hours, minutes] = details.time.split(":").map(Number);
  const start = parseIsoDate(details.date);
  start.setHours(hours, minutes, 0, 0);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const stamp = (date: Date) =>
    `${toIsoDate(date).replace(/-/g, "")}T${pad(date.getHours())}${pad(date.getMinutes())}00`;

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Endopai//Consultation//EN",
    "BEGIN:VEVENT",
    `UID:${appointmentRef(details.id) || Date.now()}@endopai.com`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
    `DTSTART;TZID=Asia/Tbilisi:${stamp(start)}`,
    `DTEND;TZID=Asia/Tbilisi:${stamp(end)}`,
    `SUMMARY:${icsEscape(details.title)}`,
    `DESCRIPTION:${icsEscape(details.description)}`,
    `LOCATION:${icsEscape(details.location)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `endopai-${details.date}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};
