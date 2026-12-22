export const DEPARTMENTS = [
  "Computer Science and Engineering",
  "Software Engineering",
  "Multimedia & Creative Technology",
  "Computing and Information System",
  "Information Technology & Management",
  "Robotics and Mechatronics Engineering",
  "Artificial Intelligence and Data Engineering",
  "Business Administration",
  "Management",
  "Real Estate",
  "Tourism & Hospitality Management",
  "Innovation & Entrepreneurship",
  "Accounting",
  "Finance & Banking",
  "Marketing",
  "English",
  "Law",
  "Journalism, Media and Communication",
  "Development Studies",
  "Information Science and Library Management",
  "Information and Communication Engineering",
  "Textile Engineering",
  "Electrical and Electronic Engineering",
  "Architecture",
  "Civil Engineering",
  "Environmental Science and Disaster Management",
  "Pharmacy",
  "Nutrition and Food Engineering",
  "Public Health",
  "Physical Education & Sports Science",
  "Genetic Engineering and Biotechnology",
  "ICT Education",
  "Agricultural Science",
  "Fisheries",
];

export const toDateSafe = (value) => {
  if (!value) return null;
  if (typeof value.toDate === "function") {
    const d = value.toDate();
    return Number.isNaN(d?.getTime?.()) ? null : d;
  }
  if (typeof value.seconds === "number") {
    const d = new Date(value.seconds * 1000);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

// Date formatter
export const formatDate = (dateValue) => {
  const date = toDateSafe(dateValue);
  if (!date) return "";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

export const formatTime = (dateValue) => {
  const date = toDateSafe(dateValue);
  if (!date) return "";
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const formatDateTime = (dateValue) => {
  const date = toDateSafe(dateValue);
  if (!date) return "";
  return date.toLocaleString("en-US");
};

export const isEventApproved = (event) =>
  event?.approved === true || event?.status === "approved";

// Number formatter
export const formatNumber = (num) => {
  if (num == null) return '0';
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
};

// Email validator
export const validateEmail = (email) => {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(String(email).toLowerCase());
};

// Name validator (basic)
export const validateName = (name) => {
  return name && name.length >= 2 && name.length <= 100;
};

// Phone validator (basic)
export const validatePhone = (phone) => {
  const re = /^\+?[1-9]\d{1,14}$/; // E.164 format
  return re.test(phone);
};