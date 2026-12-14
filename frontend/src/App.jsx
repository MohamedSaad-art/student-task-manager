import { useEffect, useMemo, useRef, useState } from "react";
import "./App.css";
import {
  DEGREE_SUGGESTIONS,
  DEPARTMENT_SUGGESTIONS,
  INDIAN_COLLEGES,
} from "./data/indianEducationSuggestions";

const API_URL = "http://localhost:5000/api/tasks";
const PROFILE_API_URL = "http://localhost:5000/api/profile";
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEK_START_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TASK_PRIORITIES = ["High", "Medium", "Low"];
const DEGREE_OPTIONS = DEGREE_SUGGESTIONS.map((value) => ({ value }));
const DEPARTMENT_OPTIONS = DEPARTMENT_SUGGESTIONS.map((value) => ({ value }));
const PROFILE_PHOTO_MAX_BYTES = 2 * 1024 * 1024;
const PROFILE_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const EMPTY_PROFILE = {
  fullName: "",
  email: "",
  photoUrl: "",
  photoData: "",
  college: "",
  state: "",
  district: "",
  city: "",
  degree: "",
  department: "",
  currentYear: "",
  currentYearNumber: null,
  currentSemesterNumber: null,
  graduationYear: "",
  summary: "",
};
const TASK_FILTERS = [
  { id: "all", label: "All Tasks" },
  { id: "pending", label: "Pending" },
  { id: "completed", label: "Completed" },
  { id: "overdue", label: "Overdue" },
  { id: "upcoming", label: "Upcoming" },
];

function getOrdinal(value) {
  const number = Number(value);
  const remainder = number % 100;
  const suffix = remainder >= 11 && remainder <= 13
    ? "th"
    : ({ 1: "st", 2: "nd", 3: "rd" }[number % 10] || "th");
  return `${number}${suffix}`;
}

function parseLegacyAcademicProgress(value) {
  const yearMatch = value.match(/(?:year\s*(\d+)|(\d+)(?:st|nd|rd|th)?\s*year)/i);
  const semesterMatch = value.match(/(?:semester\s*(\d+)|(\d+)(?:st|nd|rd|th)?\s*semester)/i);
  return {
    year: yearMatch ? Number(yearMatch[1] || yearMatch[2]) : null,
    semester: semesterMatch ? Number(semesterMatch[1] || semesterMatch[2]) : null,
  };
}

function formatAcademicProgress(profile) {
  const parts = [];
  if (Number.isInteger(profile.currentYearNumber) && profile.currentYearNumber > 0) {
    parts.push(`${getOrdinal(profile.currentYearNumber)} Year`);
  }
  if (Number.isInteger(profile.currentSemesterNumber) && profile.currentSemesterNumber > 0) {
    parts.push(`${getOrdinal(profile.currentSemesterNumber)} Semester`);
  }
  return parts.join(" · ") || profile.currentYear || "Not added";
}

function localDateValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseLocalDate(dateValue) {
  const date = new Date(`${dateValue}T12:00:00`);
  return !Number.isNaN(date.getTime()) && localDateValue(date) === dateValue ? date : null;
}

function formatTime(date) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function displayDate(dateValue, timeValue) {
  const date = dateValue ? parseLocalDate(dateValue) : null;
  const formattedDate = date && new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
  if (dateValue && !date) return "Invalid deadline";
  if (timeValue && !/^([01]\d|2[0-3]):[0-5]\d$/.test(timeValue)) return "Invalid deadline";
  if (!timeValue) return formattedDate || "No deadline";
  const time = new Date(`${dateValue || "1970-01-01"}T${timeValue}:00`);
  if (Number.isNaN(time.getTime())) return "Invalid deadline";
  const formattedTime = formatTime(time);
  if (!formattedDate) return formattedTime;
  return `${formattedDate} · ${formattedTime}`;
}

function getTaskStatus(task, now) {
  if (task.completed) return "Completed";
  if (!task.dueDate) return "Upcoming";
  const date = parseLocalDate(task.dueDate);
  if (!date) return "Upcoming";
  const deadline = task.dueTime
    ? new Date(`${task.dueDate}T${task.dueTime}:00`)
    : new Date(`${task.dueDate}T23:59:59`);
  if (Number.isNaN(deadline.getTime()) || localDateValue(deadline) !== task.dueDate) return "Upcoming";
  const remaining = deadline.getTime() - now.getTime();
  if (remaining < 0) return "Overdue";
  if (remaining <= 24 * 60 * 60 * 1000) return "Due Soon";
  return "Upcoming";
}

function Icon({ name }) {
  const paths = {
    check: <path d="m5 12 4 4L19 6" />,
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></>,
    trash: <><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="m19 6-1 14H6L5 6" /><path d="M10 11v5M14 11v5" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    left: <path d="m15 18-6-6 6-6" />,
    right: <path d="m9 18 6-6-6-6" />,
    close: <><path d="m18 6-12 12" /><path d="m6 6 12 12" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
    user: <><path d="M20 21a8 8 0 0 0-16 0" /><circle cx="12" cy="8" r="4" /></>,
  };
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  );
}

function AutocompleteField({
  id,
  label,
  value,
  suggestions,
  onChange,
  onSelect,
  placeholder,
  maxLength,
  wide = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const fieldRef = useRef(null);
  const query = value.trim().toLocaleLowerCase();
  const seenSuggestions = new Set();
  const matches = query
    ? suggestions.filter((suggestion) => (
      suggestion.value.toLocaleLowerCase().includes(query) ||
      suggestion.searchTerms?.some((term) => term.toLocaleLowerCase().includes(query))
    )).filter((suggestion) => {
      const key = `${suggestion.value.toLocaleLowerCase()}|${(suggestion.detail || "").toLocaleLowerCase()}`;
      if (seenSuggestions.has(key)) return false;
      seenSuggestions.add(key);
      return true;
    }).slice(0, 8)
    : [];
  const listId = `${id}-suggestions`;

  useEffect(() => {
    function closeOnOutsideClick(event) {
      if (!fieldRef.current?.contains(event.target)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, []);

  function selectSuggestion(suggestion) {
    onSelect(suggestion);
    setIsOpen(false);
    setActiveIndex(-1);
  }

  function handleKeyDown(event) {
    if (event.key === "Escape" && isOpen) {
      event.preventDefault();
      setIsOpen(false);
      setActiveIndex(-1);
    } else if (event.key === "ArrowDown" && matches.length) {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((current) => (current + 1) % matches.length);
    } else if (event.key === "ArrowUp" && matches.length) {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((current) => (current <= 0 ? matches.length - 1 : current - 1));
    } else if (event.key === "Enter" && isOpen && matches.length) {
      event.preventDefault();
      selectSuggestion(matches[activeIndex < 0 ? 0 : activeIndex]);
    }
  }

  return (
    <div className={`profile-field profile-autocomplete ${wide ? "profile-field-wide" : ""}`} ref={fieldRef}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isOpen && Boolean(query)}
        aria-controls={listId}
        aria-activedescendant={isOpen && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        onChange={(event) => {
          onChange(event.target.value);
          setIsOpen(true);
          setActiveIndex(-1);
        }}
        onFocus={() => setIsOpen(Boolean(value.trim()))}
        onKeyDown={handleKeyDown}
      />
      {isOpen && query && (
        <div className="autocomplete-suggestions" id={listId} role="listbox" aria-label={`${label} suggestions`}>
          {matches.length ? matches.map((suggestion, index) => (
            <button
              className={`autocomplete-suggestion ${activeIndex === index ? "active" : ""}`}
              id={`${listId}-${index}`}
              key={`${suggestion.value}-${suggestion.detail || ""}`}
              type="button"
              role="option"
              aria-selected={activeIndex === index}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => selectSuggestion(suggestion)}
            >
              <span>{suggestion.value}</span>
              {suggestion.detail && <small>{suggestion.detail}</small>}
            </button>
          )) : (
            <p className="autocomplete-empty" role="note">No matching suggestions. You can keep your custom entry.</p>
          )}
        </div>
      )}
    </div>
  );
}

function App() {
  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [taskFilter, setTaskFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [activeSection, setActiveSection] = useState("tasks");
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [profileDraft, setProfileDraft] = useState(EMPTY_PROFILE);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileEditing, setProfileEditing] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileNotice, setProfileNotice] = useState("");
  const [stateDistrictRecords, setStateDistrictRecords] = useState([]);
  const [cityRecords, setCityRecords] = useState([]);
  const [collegeRecords, setCollegeRecords] = useState([]);
  const [profileReferenceLoading, setProfileReferenceLoading] = useState(false);
  const [profileReferenceError, setProfileReferenceError] = useState("");
  const profileReferenceLoadedRef = useRef(false);
  const profileReferenceRequestRef = useRef(false);
  const profilePhotoInputRef = useRef(null);
  const selectedState = stateDistrictRecords.find(
    ({ state }) => state.toLocaleLowerCase() === profileDraft.state.trim().toLocaleLowerCase(),
  );
  const selectedDistrict = selectedState?.districts.find(
    (district) => district.toLocaleLowerCase() === profileDraft.district.trim().toLocaleLowerCase(),
  );
  const stateSuggestions = stateDistrictRecords.map(({ state }) => ({ value: state }));
  const districtSuggestions = selectedState
    ? selectedState.districts.map((district) => ({ value: district }))
    : stateDistrictRecords.flatMap(({ state, districts }) => (
      districts.map((district) => ({ value: district, detail: state }))
    ));
  const citySuggestions = useMemo(() => cityRecords
    .filter((record) => (
      (!selectedState || record.state === selectedState.state) &&
      (!selectedDistrict || record.district === selectedDistrict)
    ))
    .flatMap((record) => record.cities.map((city) => ({
      value: city,
      detail: record.district,
      state: record.state,
      district: record.district,
    }))), [cityRecords, selectedState, selectedDistrict]);
  const collegeSuggestions = useMemo(() => {
    const stored = collegeRecords
      .filter((college) => (
        (!selectedState || college.state === selectedState.state) &&
        (!selectedDistrict || college.district === selectedDistrict)
      ))
      .map((college) => ({
        value: college.name,
        detail: `${college.district}, ${college.state}`,
        state: college.state,
        district: college.district,
      }));
    const storedKeys = new Set(stored.map((college) => (
      `${college.state}|${college.district}|${college.value.toLocaleLowerCase()}`
    )));
    const curated = INDIAN_COLLEGES
      .filter((college) => (
        (!selectedState || college.state === selectedState.state) &&
        (!selectedDistrict || college.district === selectedDistrict)
      ))
      .map((college) => ({
        value: college.name,
        detail: college.district
          ? `${college.district}, ${college.state}`
          : `${college.city}, ${college.state}`,
        state: college.state,
        district: college.district,
        city: college.city,
        searchTerms: college.aliases,
      }))
      .filter((college) => !storedKeys.has(
        `${college.state}|${college.district || ""}|${college.value.toLocaleLowerCase()}`,
      ));
    return [...stored, ...curated];
  }, [collegeRecords, selectedState, selectedDistrict]);
  const [calendarView, setCalendarView] = useState("month");
  const [selectedDate, setSelectedDate] = useState(localDateValue(new Date()));
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [now, setNow] = useState(() => new Date());
  const [isSaving, setIsSaving] = useState(false);
  const dialogRef = useRef(null);
  const focusReturnRef = useRef(null);
  const isSavingRef = useRef(false);
  isSavingRef.current = isSaving;

  useEffect(() => {
    let active = true;
    fetch(API_URL)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load tasks from the server.");
        return response.json();
      })
      .then((data) => {
        if (active) setTasks(data);
      })
      .catch((fetchError) => {
        if (active) setError(fetchError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch(PROFILE_API_URL)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Could not load profile.");
        return data;
      })
      .then((data) => {
        if (!active) return;
        const loadedProfile = { ...EMPTY_PROFILE, ...data, graduationYear: data.graduationYear ?? "" };
        setProfile(loadedProfile);
        setProfileDraft(loadedProfile);
      })
      .catch((fetchError) => {
        if (active) setProfileError(fetchError.message);
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!editingId || !dialogRef.current) return undefined;

    const dialog = dialogRef.current;
    const previousOverflow = document.body.style.overflow;
    const focusableSelector = "button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";
    document.body.style.overflow = "hidden";
    dialog.querySelector("#task-title")?.focus();

    function handleDialogKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        if (!isSavingRef.current) {
          setTitle("");
          setDueDate("");
          setDueTime("");
          setPriority("Medium");
          setEditingId(null);
          setError("");
          setNotice("");
        }
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = Array.from(dialog.querySelectorAll(focusableSelector));
      if (!focusable.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleDialogKeyDown);
    return () => {
      document.removeEventListener("keydown", handleDialogKeyDown);
      document.body.style.overflow = previousOverflow;
      const returnFocus = focusReturnRef.current;
      if (returnFocus instanceof HTMLElement && returnFocus.isConnected) returnFocus.focus();
      focusReturnRef.current = null;
    };
  }, [editingId]);

  const stats = useMemo(() => ({
    total: tasks.length,
    pending: tasks.filter((item) => !item.completed).length,
    completed: tasks.filter((item) => item.completed).length,
    overdue: tasks.filter((item) => getTaskStatus(item, now) === "Overdue").length,
  }), [tasks, now]);

  const deadlineReminders = useMemo(() => tasks
    .map((task) => ({ task, status: getTaskStatus(task, now) }))
    .filter(({ status }) => status === "Due Soon" || status === "Overdue")
    .sort((a, b) => `${a.task.dueDate}T${a.task.dueTime || "23:59"}`.localeCompare(
      `${b.task.dueDate}T${b.task.dueTime || "23:59"}`,
    )), [tasks, now]);

  const upcomingTasks = useMemo(() => {
    const reminderTaskIds = new Set(deadlineReminders.map(({ task }) => task._id));
    return tasks
      .filter((task) => (task.dueDate || task.dueTime) && !task.completed && !reminderTaskIds.has(task._id))
      .sort((a, b) => `${a.dueDate || "9999-12-31"}T${a.dueTime || "23:59"}`.localeCompare(
        `${b.dueDate || "9999-12-31"}T${b.dueTime || "23:59"}`,
      ))
      .slice(0, 3);
  }, [deadlineReminders, tasks]);

  const weeklyProductivity = useMemo(() => {
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);
    const countsByDate = new Map();

    tasks.forEach((item) => {
      if (!item.completed || !item.completedAt) return;
      const completedAt = new Date(item.completedAt);
      if (Number.isNaN(completedAt.getTime()) || completedAt < weekStart || completedAt >= weekEnd) return;
      const dateKey = localDateValue(completedAt);
      countsByDate.set(dateKey, (countsByDate.get(dateKey) || 0) + 1);
    });

    const days = WEEK_START_DAYS.map((label, index) => {
      const date = new Date(weekStart);
      date.setDate(weekStart.getDate() + index);
      const dateKey = localDateValue(date);
      return { label, date, dateKey, count: countsByDate.get(dateKey) || 0 };
    });

    const formatWeekDate = (date) => new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
    }).format(date);

    return {
      days,
      range: `${formatWeekDate(weekStart)} – ${formatWeekDate(new Date(weekEnd.getTime() - 1))}`,
      completedWithoutTimestamp: tasks.filter((item) => item.completed && !item.completedAt).length,
    };
  }, [tasks, now]);

  const weeklyMaxCount = Math.max(...weeklyProductivity.days.map((day) => day.count), 0);

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return tasks
      .filter((item) => item.title.toLocaleLowerCase().includes(query))
      .filter((item) => {
        const status = getTaskStatus(item, now);
        if (taskFilter === "pending") return !item.completed;
        if (taskFilter === "completed") return item.completed;
        if (taskFilter === "overdue") return status === "Overdue";
        if (taskFilter === "upcoming") {
          return !item.completed && Boolean(item.dueDate) && ["Upcoming", "Due Soon"].includes(status);
        }
        return true;
      })
      .filter((item) => priorityFilter === "all" || (item.priority || "Medium") === priorityFilter)
      .sort((a, b) => {
        if (!a.dueDate) return b.dueDate ? 1 : 0;
        if (!b.dueDate) return -1;
        return `${a.dueDate}T${a.dueTime || "23:59"}`.localeCompare(
          `${b.dueDate}T${b.dueTime || "23:59"}`,
        );
      });
  }, [now, priorityFilter, search, taskFilter, tasks]);

  const hasActiveTaskQuery = Boolean(search.trim()) || taskFilter !== "all" || priorityFilter !== "all";
  const activeFilterLabel = TASK_FILTERS.find((filter) => filter.id === taskFilter)?.label || "All Tasks";
  const taskListHeading = [
    taskFilter === "all" ? "All tasks" : `${activeFilterLabel} tasks`,
    priorityFilter !== "all" ? `${priorityFilter} priority` : "",
  ].filter(Boolean).join(" · ");

  const calendarDays = useMemo(() => {
    const first = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
    const start = new Date(first);
    start.setDate(first.getDate() - first.getDay());
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return date;
    });
  }, [visibleMonth]);

  const calendarDisplayDays = useMemo(() => {
    if (calendarView === "month") return calendarDays;
    const selected = parseLocalDate(selectedDate) || new Date();
    if (calendarView === "day") return [selected];

    const weekStart = new Date(selected);
    weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(weekStart);
      date.setDate(weekStart.getDate() + index);
      return date;
    });
  }, [calendarDays, calendarView, selectedDate]);

  const calendarRangeLabel = useMemo(() => {
    if (calendarView === "month") {
      return new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(visibleMonth);
    }
    if (calendarView === "day") {
      return new Intl.DateTimeFormat(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      }).format(calendarDisplayDays[0]);
    }
    const rangeFormat = new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    return `${rangeFormat.format(calendarDisplayDays[0])} – ${rangeFormat.format(calendarDisplayDays[6])}`;
  }, [calendarDisplayDays, calendarView, visibleMonth]);

  const selectedDateTasks = useMemo(
    () => tasks.filter((item) => item.dueDate === selectedDate)
      .sort((a, b) => (a.dueTime || "").localeCompare(b.dueTime || "")),
    [tasks, selectedDate],
  );

  async function saveTask(event) {
    event.preventDefault();
    if (isSavingRef.current) return;
    setNotice("");
    setError("");
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Please enter a task title.");
      return;
    }
    if (dueDate && !parseLocalDate(dueDate)) {
      setError("Enter a valid deadline date.");
      return;
    }
    if (dueTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(dueTime)) {
      setError("Enter a valid deadline time.");
      return;
    }

    const payload = { title: cleanTitle, dueDate: dueDate || null, dueTime: dueTime || null, priority };
    const url = editingId ? `${API_URL}/${editingId}` : API_URL;
    isSavingRef.current = true;
    setIsSaving(true);
    try {
      const response = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save this task.");
      setTasks((current) => editingId
        ? current.map((item) => item._id === editingId ? data : item)
        : [...current, data]);
      setNotice(editingId ? "Task updated successfully." : "Task added successfully.");
      resetForm();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  }

  async function loadProfileReferenceData() {
    if (profileReferenceLoadedRef.current || profileReferenceRequestRef.current) return;
    profileReferenceRequestRef.current = true;
    setProfileReferenceLoading(true);
    setProfileReferenceError("");
    try {
      const [stateDistrictResponse, cityResponse, collegeResponse] = await Promise.all([
        fetch("/data/indian-states-districts.json"),
        fetch("/data/indian-cities.json"),
        fetch("/data/indian-colleges.json"),
      ]);
      if (!stateDistrictResponse.ok || !cityResponse.ok || !collegeResponse.ok) {
        throw new Error("Location suggestions could not be loaded. You can still enter values manually.");
      }

      const [stateDistrictData, cityData, collegeData] = await Promise.all([
        stateDistrictResponse.json(),
        cityResponse.json(),
        collegeResponse.json(),
      ]);
      if (
        !Array.isArray(stateDistrictData.states) ||
        !Array.isArray(cityData.records) ||
        !Array.isArray(collegeData.records)
      ) {
        throw new Error("Location suggestion data is invalid. You can still enter values manually.");
      }

      setStateDistrictRecords(stateDistrictData.states);
      setCityRecords(cityData.records);
      setCollegeRecords(collegeData.records);
      profileReferenceLoadedRef.current = true;
    } catch (loadError) {
      setProfileReferenceError(loadError.message);
    } finally {
      profileReferenceRequestRef.current = false;
      setProfileReferenceLoading(false);
    }
  }

  async function saveProfile(event) {
    event.preventDefault();
    setProfileError("");
    setProfileNotice("");

    const cleanProfile = {
      ...profileDraft,
      fullName: profileDraft.fullName.trim(),
      email: profileDraft.email.trim(),
      photoUrl: profileDraft.photoUrl.trim(),
      photoData: profileDraft.photoData || "",
      college: profileDraft.college.trim(),
      state: profileDraft.state.trim(),
      district: profileDraft.district.trim(),
      city: profileDraft.city.trim(),
      degree: profileDraft.degree.trim(),
      department: profileDraft.department.trim(),
      currentYear: profileDraft.currentYear.trim(),
      currentYearNumber: profileDraft.currentYearNumber === "" || profileDraft.currentYearNumber === null
        ? null
        : Number(profileDraft.currentYearNumber),
      currentSemesterNumber: profileDraft.currentSemesterNumber === "" || profileDraft.currentSemesterNumber === null
        ? null
        : Number(profileDraft.currentSemesterNumber),
      summary: profileDraft.summary.trim(),
      graduationYear: profileDraft.graduationYear === "" ? null : Number(profileDraft.graduationYear),
    };
    if (!cleanProfile.fullName) {
      setProfileError("Please enter your full name.");
      return;
    }
    if (cleanProfile.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanProfile.email)) {
      setProfileError("Please enter a valid email address.");
      return;
    }
    if (
      cleanProfile.currentYearNumber !== null &&
      (!Number.isInteger(cleanProfile.currentYearNumber) ||
        cleanProfile.currentYearNumber < 1 ||
        cleanProfile.currentYearNumber > 10)
    ) {
      setProfileError("Current year must be a whole number between 1 and 10.");
      return;
    }
    if (
      cleanProfile.currentSemesterNumber !== null &&
      (!Number.isInteger(cleanProfile.currentSemesterNumber) ||
        cleanProfile.currentSemesterNumber < 1 ||
        cleanProfile.currentSemesterNumber > 12)
    ) {
      setProfileError("Current semester must be a whole number between 1 and 12.");
      return;
    }
    if (cleanProfile.photoUrl) {
      try {
        const photoUrl = new URL(cleanProfile.photoUrl);
        if (!["http:", "https:"].includes(photoUrl.protocol)) throw new Error("Unsupported protocol");
      } catch {
        setProfileError("Enter a valid HTTP or HTTPS profile photo URL.");
        return;
      }
    }
    if (
      cleanProfile.graduationYear !== null &&
      (!Number.isInteger(cleanProfile.graduationYear) || cleanProfile.graduationYear < 1900 || cleanProfile.graduationYear > 2200)
    ) {
      setProfileError("Graduation year must be between 1900 and 2200.");
      return;
    }

    setProfileSaving(true);
    try {
      const response = await fetch(PROFILE_API_URL, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cleanProfile),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save profile.");
      const savedProfile = { ...EMPTY_PROFILE, ...data, graduationYear: data.graduationYear ?? "" };
      setProfile(savedProfile);
      setProfileDraft(savedProfile);
      setProfileEditing(false);
      setProfileNotice("Profile saved successfully.");
    } catch (saveError) {
      setProfileError(saveError.message);
    } finally {
      setProfileSaving(false);
    }
  }

  function beginProfileEdit() {
    const legacyAcademic = parseLegacyAcademicProgress(profile.currentYear || "");
    setProfileDraft({
      ...profile,
      currentYear: legacyAcademic.year !== null || legacyAcademic.semester !== null
        ? ""
        : profile.currentYear || "",
      currentYearNumber: profile.currentYearNumber ?? legacyAcademic.year ?? "",
      currentSemesterNumber: profile.currentSemesterNumber ?? legacyAcademic.semester ?? "",
    });
    setProfileError("");
    setProfileNotice("");
    setProfileEditing(true);
    void loadProfileReferenceData();
  }

  function cancelProfileEdit() {
    if (profileSaving) return;
    setProfileDraft({ ...profile });
    setProfileError("");
    setProfileNotice("");
    setProfileEditing(false);
  }

  function updateProfileDraft(field, value) {
    setProfileDraft((current) => ({ ...current, [field]: value }));
  }

  function selectProfileState(suggestion) {
    setProfileDraft((current) => {
      if (current.state.toLocaleLowerCase() === suggestion.value.toLocaleLowerCase()) {
        return { ...current, state: suggestion.value };
      }
      return { ...current, state: suggestion.value, district: "", city: "" };
    });
  }

  function selectProfileDistrict(suggestion) {
    setProfileDraft((current) => {
      const state = suggestion.detail || current.state;
      if (
        current.district.toLocaleLowerCase() === suggestion.value.toLocaleLowerCase() &&
        current.state.toLocaleLowerCase() === state.toLocaleLowerCase()
      ) {
        return { ...current, state, district: suggestion.value };
      }
      return { ...current, state, district: suggestion.value, city: "" };
    });
  }

  function selectProfileCity(suggestion) {
    setProfileDraft((current) => ({
      ...current,
      city: suggestion.value,
      ...(suggestion.state ? { state: suggestion.state } : {}),
      ...(suggestion.district ? { district: suggestion.district } : {}),
    }));
  }

  function selectCollegeSuggestion(suggestion) {
    setProfileDraft((current) => ({
      ...current,
      college: suggestion.value,
      state: suggestion.state || current.state,
      district: suggestion.district || current.district,
      city: suggestion.city || (
        suggestion.state !== current.state || suggestion.district !== current.district
          ? ""
          : current.city
      ),
    }));
  }

  function handleProfilePhotoChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!PROFILE_PHOTO_TYPES.includes(file.type)) {
      setProfileError("Choose a JPG, JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > PROFILE_PHOTO_MAX_BYTES) {
      setProfileError("Profile photos must be 2 MB or smaller.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string" || !reader.result.startsWith(`data:${file.type};base64,`)) {
        setProfileError("The selected image could not be previewed. Choose another file.");
        return;
      }
      updateProfileDraft("photoData", reader.result);
      setProfileError("");
    };
    reader.onerror = () => setProfileError("The selected image could not be read. Choose another file.");
    reader.readAsDataURL(file);
  }

  function resetForm() {
    setTitle("");
    setDueDate("");
    setDueTime("");
    setPriority("Medium");
    setEditingId(null);
  }

  function cancelEdit() {
    if (isSavingRef.current) return;
    resetForm();
    setError("");
    setNotice("");
  }

  function beginEdit(task) {
    focusReturnRef.current = document.activeElement;
    setTitle(task.title);
    setDueDate(task.dueDate || "");
    setDueTime(task.dueTime || "");
    setPriority(task.priority || "Medium");
    setEditingId(task._id);
    setError("");
    setNotice("");
    setActiveSection("tasks");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function navigateCalendar(direction) {
    if (calendarView === "month") {
      const nextMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + direction, 1);
      const currentDay = parseLocalDate(selectedDate)?.getDate() || 1;
      const daysInMonth = new Date(nextMonth.getFullYear(), nextMonth.getMonth() + 1, 0).getDate();
      const nextSelectedDate = new Date(
        nextMonth.getFullYear(),
        nextMonth.getMonth(),
        Math.min(currentDay, daysInMonth),
      );
      setVisibleMonth(nextMonth);
      setSelectedDate(localDateValue(nextSelectedDate));
      return;
    }

    const nextSelectedDate = parseLocalDate(selectedDate) || new Date();
    nextSelectedDate.setDate(nextSelectedDate.getDate() + direction * (calendarView === "week" ? 7 : 1));
    setSelectedDate(localDateValue(nextSelectedDate));
    setVisibleMonth(new Date(nextSelectedDate.getFullYear(), nextSelectedDate.getMonth(), 1));
  }

  function selectCalendarDate(dateValue) {
    setSelectedDate(dateValue);
    const date = parseLocalDate(dateValue);
    if (date && (date.getMonth() !== visibleMonth.getMonth() || date.getFullYear() !== visibleMonth.getFullYear())) {
      setVisibleMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    }
  }

  async function updateTask(id, changes, successMessage) {
    setError("");
    setNotice("");
    const currentTask = tasks.find((item) => item._id === id);
    if (!currentTask) return;
    try {
      const response = await fetch(`${API_URL}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...currentTask, ...changes }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not update this task.");
      setTasks((current) => current.map((item) => item._id === id ? data : item));
      setNotice(successMessage);
    } catch (updateError) {
      setError(updateError.message);
    }
  }

  async function deleteTask(id) {
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API_URL}/${id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not delete this task.");
      setTasks((current) => current.filter((item) => item._id !== id));
      if (editingId === id) resetForm();
      setNotice("Task deleted.");
    } catch (deleteError) {
      setError(deleteError.message);
    }
  }

  function renderTaskCard(task) {
    const status = getTaskStatus(task, now);
    const taskPriority = TASK_PRIORITIES.includes(task.priority) ? task.priority : "Medium";
    return (
      <article className={`task-card ${status === "Overdue" ? "task-card-overdue" : ""}`} key={task._id}>
        <button
          className={`complete-toggle ${task.completed ? "is-complete" : ""}`}
          onClick={() => updateTask(
            task._id,
            { completed: !task.completed },
            task.completed ? "Task moved back to pending." : "Task marked as completed.",
          )}
          aria-label={task.completed ? `Mark ${task.title} as pending` : `Complete ${task.title}`}
          title={task.completed ? "Mark as pending" : "Mark as completed"}
        >
          {task.completed && <Icon name="check" />}
        </button>
        <div className="task-card-content">
          <div className="task-heading-row">
            <h3 className={task.completed ? "task-title completed-title" : "task-title"}>{task.title}</h3>
            <div className="task-badges">
              <span className={`priority-pill priority-${taskPriority.toLowerCase()}`}>{taskPriority} priority</span>
              <span className={`status-pill status-${status.toLowerCase().replace(" ", "-")}`}>{status}</span>
            </div>
          </div>
          <p className="task-deadline">
            <Icon name="calendar" />
            {displayDate(task.dueDate, task.dueTime)}
          </p>
        </div>
        <div className="task-actions">
          <button className="icon-button" onClick={() => beginEdit(task)} aria-label={`Edit ${task.title}`} title="Edit task">
            <Icon name="edit" />
          </button>
          <button className="icon-button delete-button" onClick={() => deleteTask(task._id)} aria-label={`Delete ${task.title}`} title="Delete task">
            <Icon name="trash" />
          </button>
        </div>
      </article>
    );
  }

  const taskForm = (
    <form className={`task-form ${editingId ? "edit-modal-form" : ""}`} onSubmit={saveTask} aria-busy={isSaving}>
      <fieldset className="task-form-fields" disabled={isSaving}>
        <label className="field-label" htmlFor="task-title">Task title</label>
        <div className="title-input-wrap">
          <input id="task-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Finish biology assignment" maxLength="200" />
          {!title && <span className="input-plus"><Icon name="plus" /></span>}
        </div>
        <div className="deadline-fields">
          <label className="deadline-field"><span className="field-label">Due date <span className="optional-label">optional</span></span><input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label>
          <label className="deadline-field"><span className="field-label">Deadline time <span className="optional-label">optional</span></span><input type="time" value={dueTime} onChange={(event) => setDueTime(event.target.value)} /></label>
          <label className="deadline-field"><span className="field-label">Priority</span><select value={priority} onChange={(event) => setPriority(event.target.value)}>{TASK_PRIORITIES.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
        </div>
      </fieldset>
      {error && <p className="form-message error-message" role="alert">{error}</p>}
      {notice && <p className="form-message success-message" role="status">{notice}</p>}
      <div className="form-actions">
        {editingId && <button className="cancel-button" type="button" onClick={cancelEdit} disabled={isSaving}>Cancel</button>}
        <button className="primary-button" type="submit" disabled={isSaving}>
          {isSaving ? <span className="button-spinner" aria-hidden="true" /> : <Icon name={editingId ? "check" : "plus"} />}
          {isSaving ? "Saving..." : editingId ? "Save Changes" : "Add task"}
        </button>
      </div>
    </form>
  );

  return (
    <>
    <div className="app-shell" inert={editingId ? true : undefined}>
      <aside className="sidebar">
        <a className="brand" href="#" onClick={() => setActiveSection("tasks")}>
          <span className="brand-mark"><Icon name="check" /></span>
          <span>Studyflow</span>
        </a>
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          <button className={activeSection === "tasks" ? "nav-link active" : "nav-link"} onClick={() => setActiveSection("tasks")}>
            <span className="nav-symbol">▦</span> My tasks
          </button>
          <button className={activeSection === "calendar" ? "nav-link active" : "nav-link"} onClick={() => setActiveSection("calendar")}>
            <Icon name="calendar" /> Calendar
          </button>
          <button className={activeSection === "profile" ? "nav-link active" : "nav-link"} onClick={() => setActiveSection("profile")}>
            <Icon name="user" /> Profile
          </button>
        </nav>
        <div className="sidebar-tip">
          <div className="tip-spark">✦</div>
          <strong>One step at a time</strong>
          <p>Small wins add up. Keep showing up for your goals.</p>
        </div>
        <div className="sidebar-footer"><span className="avatar">S</span><span>Student workspace</span></div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">Workspace <span>/</span> {activeSection === "calendar" ? "Calendar" : activeSection === "profile" ? "Profile" : "My tasks"}</div>
          <div className="today-label">{new Intl.DateTimeFormat(undefined, { weekday: "long", month: "short", day: "numeric" }).format(now)}</div>
        </header>

        <div className="page-content">
          <section className="welcome-row">
            <div>
              <p className="eyebrow">YOUR STUDY SPACE</p>
              <h1>{activeSection === "calendar" ? "Task calendar" : activeSection === "profile" ? "Your profile" : "Make today count."}</h1>
              <p className="welcome-copy">
                {activeSection === "calendar"
                  ? "See what’s coming up and plan your study time."
                  : activeSection === "profile"
                    ? "Manage your personal, education, and professional details."
                  : "Keep your assignments organized and your goals in sight."}
              </p>
            </div>
            <div className="date-stamp"><span className="date-stamp-icon">✳</span><span>Stay focused<br /><strong>You’ve got this</strong></span></div>
          </section>

          {activeSection !== "profile" && <section className="stats-grid" aria-label="Task statistics">
            <div className="stat-card stat-total"><span className="stat-icon">▦</span><span className="stat-label">Total tasks</span><strong>{stats.total}</strong><span className="stat-foot">In your workspace</span></div>
            <div className="stat-card stat-pending"><span className="stat-icon">◷</span><span className="stat-label">Pending</span><strong>{stats.pending}</strong><span className="stat-foot">Ready when you are</span></div>
            <div className="stat-card stat-completed"><span className="stat-icon">✓</span><span className="stat-label">Completed</span><strong>{stats.completed}</strong><span className="stat-foot">Look at you go</span></div>
            <div className="stat-card stat-overdue"><span className="stat-icon">!</span><span className="stat-label">Overdue</span><strong>{stats.overdue}</strong><span className="stat-foot">Needs your attention</span></div>
          </section>}

          {activeSection !== "profile" && deadlineReminders.length > 0 && (
            <section className="panel reminder-panel" aria-labelledby="deadline-reminders-heading" aria-live="polite">
              <div className="panel-heading reminder-heading">
                <div>
                  <p className="eyebrow">IN-APP DEADLINE REMINDERS</p>
                  <h2 id="deadline-reminders-heading">Deadlines to check <span className="reminder-count">{deadlineReminders.length}</span></h2>
                </div>
                <span className="reminder-description">Due soon or overdue</span>
              </div>
              <div className="reminder-list">
                {deadlineReminders.map(({ task, status }) => (
                  <div className={`reminder-item ${status === "Overdue" ? "overdue" : "due-soon"}`} key={task._id}>
                    <span className="reminder-marker" aria-hidden="true">!</span>
                    <button className="reminder-task-open" onClick={() => beginEdit(task)} aria-label={`Edit ${task.title}`}>
                      <strong>{task.title}</strong>
                      <span>{displayDate(task.dueDate, task.dueTime)}</span>
                    </button>
                    <span className={`reminder-status ${status === "Overdue" ? "overdue" : "due-soon"}`}>{status}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeSection === "tasks" && (
            <section className="panel weekly-chart-panel" aria-labelledby="weekly-productivity-heading">
              <div className="panel-heading weekly-chart-heading">
                <div>
                  <p className="eyebrow">YOUR MOMENTUM</p>
                  <h2 id="weekly-productivity-heading">Weekly productivity</h2>
                </div>
                <div className="weekly-chart-summary">
                  <span>{weeklyProductivity.range}</span>
                  <strong>{weeklyProductivity.days.reduce((total, day) => total + day.count, 0)} completed</strong>
                </div>
              </div>
              {weeklyProductivity.days.every((day) => day.count === 0) && (
                <p className="weekly-chart-note">No tasks completed this week yet.</p>
              )}
              {weeklyProductivity.completedWithoutTimestamp > 0 && (
                <p className="weekly-chart-note">
                  {weeklyProductivity.completedWithoutTimestamp} previously completed task
                  {weeklyProductivity.completedWithoutTimestamp === 1 ? " has" : "s have"} no recorded completion date and {weeklyProductivity.completedWithoutTimestamp === 1 ? "is" : "are"} not included.
                </p>
              )}
              <div className="weekly-chart" role="list" aria-label="Completed tasks by day this week">
                {weeklyProductivity.days.map((day) => {
                  const barHeight = weeklyMaxCount ? `${(day.count / weeklyMaxCount) * 100}%` : "0%";
                  return (
                    <div className={`weekly-chart-day ${day.dateKey === localDateValue(now) ? "is-today" : ""}`}
                      key={day.dateKey} role="listitem" aria-label={`${day.label}: ${day.count} completed`}>
                      <span className="weekly-chart-count">{day.count}</span>
                      <div className="weekly-chart-track" aria-hidden="true">
                        <div className="weekly-chart-bar" style={{ height: barHeight }} />
                      </div>
                      <span className="weekly-chart-label">{day.label}</span>
                      <span className="weekly-chart-date">{day.date.getDate()}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {activeSection === "profile" ? (
            <section className="profile-page panel" aria-labelledby="profile-page-heading">
              <div className="profile-page-header">
                <div>
                  <p className="eyebrow">WORKSPACE PROFILE</p>
                  <h2 id="profile-page-heading">Personal profile</h2>
                  <p>Your profile is shared with anyone using this workspace.</p>
                </div>
                {!profileEditing && !profileLoading && (
                  <button className="profile-edit-button" type="button" onClick={beginProfileEdit}>
                    <Icon name="edit" /> {profile.fullName ? "Edit Profile" : "Add Profile Details"}
                  </button>
                )}
              </div>

              {profileError && !profileEditing && <p className="profile-message error-message" role="alert">{profileError}</p>}
              {profileNotice && !profileEditing && <p className="profile-message success-message" role="status">{profileNotice}</p>}

              {profileLoading ? (
                <div className="profile-empty-state"><span className="loading-dot" />Loading profile...</div>
              ) : profileEditing ? (
                <form className="profile-form" onSubmit={saveProfile} aria-busy={profileSaving}>
                  <section className="profile-form-section">
                    <h3>Personal information</h3>
                    <div className="profile-fields-grid">
                      <label className="profile-field"><span>Full name <b>*</b></span><input autoComplete="name" value={profileDraft.fullName} onChange={(event) => updateProfileDraft("fullName", event.target.value)} maxLength={100} required /></label>
                      <label className="profile-field"><span>Email</span><input type="email" autoComplete="email" value={profileDraft.email} onChange={(event) => updateProfileDraft("email", event.target.value)} maxLength={254} /></label>
                      <div className="profile-photo-upload profile-field-wide">
                        <div className="profile-photo-preview" aria-label="Profile photo preview">
                          {profileDraft.photoData || profileDraft.photoUrl
                            ? <img src={profileDraft.photoData || profileDraft.photoUrl} alt="Profile photo preview" />
                            : profileDraft.fullName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || <Icon name="user" />}
                        </div>
                        <div className="profile-photo-actions">
                          <input
                            ref={profilePhotoInputRef}
                            className="profile-photo-file-input"
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                            aria-label="Choose a profile photo"
                            onChange={handleProfilePhotoChange}
                          />
                          <button
                            className="profile-photo-button"
                            type="button"
                            onClick={() => profilePhotoInputRef.current?.click()}
                            disabled={profileSaving}
                          >
                            {profileDraft.photoData || profileDraft.photoUrl ? "Replace Profile Photo" : "Upload Profile Photo"}
                          </button>
                          {(profileDraft.photoData || profileDraft.photoUrl) && (
                            <button
                              className="profile-photo-remove"
                              type="button"
                              onClick={() => setProfileDraft((current) => ({ ...current, photoData: "", photoUrl: "" }))}
                              disabled={profileSaving}
                            >
                              Remove photo
                            </button>
                          )}
                          <small>JPG, JPEG, PNG, or WebP. Maximum file size: 2 MB.</small>
                        </div>
                      </div>
                    </div>
                  </section>
                  <section className="profile-form-section">
                    <h3>Education</h3>
                    <div className="profile-fields-grid">
                      <AutocompleteField
                        id="profile-state"
                        label="State / Union Territory"
                        value={profileDraft.state}
                        suggestions={stateSuggestions}
                        onChange={(value) => updateProfileDraft("state", value)}
                        onSelect={selectProfileState}
                        placeholder="Search or enter a state"
                        maxLength={100}
                      />
                      <AutocompleteField
                        id="profile-district"
                        label="District"
                        value={profileDraft.district}
                        suggestions={districtSuggestions}
                        onChange={(value) => updateProfileDraft("district", value)}
                        onSelect={selectProfileDistrict}
                        placeholder="Search or enter a district"
                        maxLength={100}
                      />
                      <AutocompleteField
                        id="profile-city"
                        label="City"
                        value={profileDraft.city}
                        suggestions={citySuggestions}
                        onChange={(value) => updateProfileDraft("city", value)}
                        onSelect={selectProfileCity}
                        placeholder="Search or enter a city"
                        maxLength={100}
                      />
                      <AutocompleteField
                        id="profile-college"
                        label="College / University"
                        value={profileDraft.college}
                        suggestions={collegeSuggestions}
                        onChange={(value) => updateProfileDraft("college", value)}
                        onSelect={selectCollegeSuggestion}
                        placeholder="Search or enter an institution"
                        maxLength={150}
                        wide
                      />
                      <p className="profile-field-note">College suggestions are an AICTE-based snapshot, not a complete directory. You can enter any institution manually.</p>
                      {profileReferenceLoading && <p className="profile-field-note" role="status">Loading city and college suggestions…</p>}
                      {profileReferenceError && (
                        <p className="profile-field-note profile-reference-error" role="status">
                          {profileReferenceError}{" "}
                          <button type="button" onClick={() => void loadProfileReferenceData()}>Retry</button>
                        </p>
                      )}
                      <AutocompleteField
                        id="profile-degree"
                        label="Degree"
                        value={profileDraft.degree}
                        suggestions={DEGREE_OPTIONS}
                        onChange={(value) => updateProfileDraft("degree", value)}
                        onSelect={(suggestion) => updateProfileDraft("degree", suggestion.value)}
                        placeholder="Search or enter a degree"
                        maxLength={100}
                      />
                      <AutocompleteField
                        id="profile-department"
                        label="Department / Course"
                        value={profileDraft.department}
                        suggestions={DEPARTMENT_OPTIONS}
                        onChange={(value) => updateProfileDraft("department", value)}
                        onSelect={(suggestion) => updateProfileDraft("department", suggestion.value)}
                        placeholder="Search or enter a course"
                        maxLength={120}
                      />
                      <label className="profile-field"><span>Current Year</span><input type="number" min="1" max="10" step="1" placeholder="e.g. 2" value={profileDraft.currentYearNumber ?? ""} onChange={(event) => updateProfileDraft("currentYearNumber", event.target.value)} /></label>
                      <label className="profile-field"><span>Current Semester</span><input type="number" min="1" max="12" step="1" placeholder="e.g. 3" value={profileDraft.currentSemesterNumber ?? ""} onChange={(event) => updateProfileDraft("currentSemesterNumber", event.target.value)} /></label>
                      <label className="profile-field"><span>Graduation year</span><input type="number" min="1900" max="2200" step="1" value={profileDraft.graduationYear} onChange={(event) => updateProfileDraft("graduationYear", event.target.value)} /></label>
                    </div>
                  </section>
                  <section className="profile-form-section">
                    <h3>Professional summary</h3>
                    <label className="profile-field"><span>About you</span><textarea rows="4" placeholder="Share a short introduction, your interests, or career goals." value={profileDraft.summary} onChange={(event) => updateProfileDraft("summary", event.target.value)} maxLength={1000} /></label>
                  </section>
                  {profileError && <p className="profile-message error-message" role="alert">{profileError}</p>}
                  <div className="profile-form-actions">
                    <button className="profile-cancel-button" type="button" onClick={cancelProfileEdit} disabled={profileSaving}>Cancel</button>
                    <button className="profile-save-button" type="submit" disabled={profileSaving}>{profileSaving ? "Saving..." : "Save Changes"}</button>
                  </div>
                </form>
              ) : profile.fullName ? (
                <div className="profile-details">
                  <div className="profile-identity">
                    <div className="profile-avatar">
                      {profile.photoData || profile.photoUrl
                        ? <img src={profile.photoData || profile.photoUrl} alt={`${profile.fullName} profile`} />
                        : profile.fullName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}
                    </div>
                    <div><h3>{profile.fullName}</h3><p>{profile.email || "Email not added"}</p></div>
                  </div>
                  <div className="profile-details-grid">
                    <section className="profile-detail-section">
                      <h3>Education</h3>
                      <dl>
                        <div><dt>College / University</dt><dd>{profile.college || "Not added"}</dd></div>
                        <div><dt>State</dt><dd>{profile.state || "Not added"}</dd></div>
                        <div><dt>District</dt><dd>{profile.district || "Not added"}</dd></div>
                        <div><dt>City</dt><dd>{profile.city || "Not added"}</dd></div>
                        <div><dt>Degree</dt><dd>{profile.degree || "Not added"}</dd></div>
                        <div><dt>Department / Course</dt><dd>{profile.department || "Not added"}</dd></div>
                        <div><dt>Current Year / Semester</dt><dd>{formatAcademicProgress(profile)}</dd></div>
                        <div><dt>Graduation year</dt><dd>{profile.graduationYear || "Not added"}</dd></div>
                      </dl>
                    </section>
                    <section className="profile-detail-section profile-summary-section">
                      <h3>Professional summary</h3>
                      <p>{profile.summary || "Add a short introduction to tell people about your background and goals."}</p>
                    </section>
                  </div>
                </div>
              ) : (
                <div className="profile-empty-state">
                  <div className="profile-empty-avatar"><Icon name="user" /></div>
                  <h3>Your profile is ready to personalize</h3>
                  <p>Add your personal and education details, plus a short professional introduction.</p>
                  <button className="profile-edit-button" type="button" onClick={beginProfileEdit}>Add Profile Details</button>
                </div>
              )}
            </section>
          ) : activeSection === "calendar" ? (
            <section className="panel calendar-panel">
              <div className="panel-heading calendar-heading">
                <div><p className="eyebrow">PLAN AHEAD</p><h2>Your calendar</h2></div>
                <div className="calendar-toolbar">
                  <div className="calendar-view-switch" role="group" aria-label="Calendar view">
                    {["month", "week", "day"].map((view) => (
                      <button key={view} className={calendarView === view ? "active" : ""}
                        aria-pressed={calendarView === view} onClick={() => setCalendarView(view)}>
                        {view[0].toUpperCase() + view.slice(1)}
                      </button>
                    ))}
                  </div>
                  <div className="month-controls">
                    <button className="icon-button" aria-label={`Previous ${calendarView}`} onClick={() => navigateCalendar(-1)}><Icon name="left" /></button>
                    <strong>{calendarRangeLabel}</strong>
                    <button className="icon-button" aria-label={`Next ${calendarView}`} onClick={() => navigateCalendar(1)}><Icon name="right" /></button>
                    <button className="today-button" onClick={() => {
                      const today = new Date();
                      setVisibleMonth(new Date(today.getFullYear(), today.getMonth(), 1));
                      setSelectedDate(localDateValue(today));
                    }}>Today</button>
                  </div>
                </div>
              </div>
              <div className="calendar-legend" aria-label="Task status legend">
                <span><i className="legend-dot pending" /> Pending</span>
                <span><i className="legend-dot completed" /> Completed</span>
                <span><i className="legend-dot overdue" /> Overdue</span>
              </div>
              <div className="calendar-layout">
                <div className={`calendar-grid calendar-grid-${calendarView}`} role="grid" aria-label={`${calendarView} task calendar`}>
                  {calendarView === "month" && WEEKDAYS.map((day) => <div className="weekday" key={day}>{day}</div>)}
                  {calendarView === "week" && calendarDisplayDays.map((date) => (
                    <div className="weekday week-weekday" key={localDateValue(date)}>
                      <span>{new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(date)}</span>
                      <strong>{date.getDate()}</strong>
                    </div>
                  ))}
                  {calendarDisplayDays.map((date) => {
                    const dateValue = localDateValue(date);
                    const dayTasks = tasks.filter((item) => item.dueDate === dateValue);
                    const outsideMonth = calendarView === "month" && date.getMonth() !== visibleMonth.getMonth();
                    return (
                      <button
                        key={dateValue}
                        className={`calendar-day ${outsideMonth ? "outside-month" : ""} ${dateValue === selectedDate ? "selected-day" : ""} ${dateValue === localDateValue(now) ? "today-day" : ""}`}
                        onClick={() => selectCalendarDate(dateValue)}
                        aria-label={`${dateValue}, ${dayTasks.length} tasks`}
                        aria-pressed={dateValue === selectedDate}
                      >
                        <span>{date.getDate()}</span>
                        {(calendarView === "day" || dayTasks.length > 0) && (
                          <span className="day-task-count">{dayTasks.length} {dayTasks.length === 1 ? "task" : "tasks"}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <aside className="selected-day-panel">
                  <p className="eyebrow">SELECTED DAY</p>
                  <h3>{new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(new Date(`${selectedDate}T12:00:00`))}</h3>
                  {selectedDateTasks.length ? (
                    <div className="calendar-task-list">
                      {selectedDateTasks.map((task) => {
                        const status = getTaskStatus(task, now);
                        const state = task.completed ? "completed" : status === "Overdue" ? "overdue" : "pending";
                        const label = task.completed ? "Completed" : status === "Overdue" ? "Overdue" : "Pending";
                        return (
                          <div className="calendar-task" key={task._id}>
                            <span className={`calendar-task-dot ${state}`} />
                            <button className="calendar-task-open" onClick={() => beginEdit(task)} aria-label={`Edit ${task.title}`}>
                              <strong>{task.title}</strong>
                              {task.dueTime && <span>{formatTime(new Date(`${selectedDate}T${task.dueTime}:00`))}</span>}
                            </button>
                            <span className={`calendar-task-state ${state}`}>{label}</span>
                          </div>
                        );
                      })}
                    </div>
                  ) : <p className="empty-day">Nothing scheduled for this day. Enjoy the breathing room.</p>}
                </aside>
              </div>
            </section>
          ) : (
            <div className="workspace-grid">
              <section className="panel task-panel">
                <div className="panel-heading">
                  <div><p className="eyebrow">YOUR TO-DO LIST</p><h2>My tasks <span className="heading-count">{tasks.length}</span></h2></div>
                  <button className="calendar-shortcut" onClick={() => setActiveSection("calendar")}><Icon name="calendar" /> Calendar</button>
                </div>

                {!editingId && taskForm}

                <div className="list-toolbar">
                  <div><h2>{taskListHeading}</h2><span>{filteredTasks.length} {filteredTasks.length === 1 ? "task" : "tasks"}</span></div>
                  <label className="search-field">
                    <Icon name="search" />
                    <input type="search" placeholder="Search tasks..." value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search tasks by title" />
                  </label>
                </div>

                <div className="task-filter-bar">
                  <div className="task-filters" role="group" aria-label="Task filters">
                    {TASK_FILTERS.map((filter) => (
                      <button
                        key={filter.id}
                        className={`task-filter-button ${taskFilter === filter.id ? "active" : ""}`}
                        aria-pressed={taskFilter === filter.id}
                        onClick={() => setTaskFilter(filter.id)}
                      >
                        {filter.label}
                      </button>
                    ))}
                  </div>
                  <label className="priority-filter">
                    Priority
                    <select aria-label="Filter by priority" value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)}>
                      <option value="all">All priorities</option>
                      {TASK_PRIORITIES.map((value) => <option key={value} value={value}>{value}</option>)}
                    </select>
                  </label>
                </div>

                <div className="task-list">
                  {loading ? <div className="empty-state"><span className="loading-dot" />Loading your tasks...</div>
                    : filteredTasks.length ? filteredTasks.map(renderTaskCard)
                      : <div className="empty-state"><span className="empty-state-icon">⌕</span><strong>{hasActiveTaskQuery ? "No matching tasks" : "Nothing on your list yet"}</strong><span>{hasActiveTaskQuery ? "Try a different search or filter." : "Add your first task above and get started."}</span></div>}
                </div>
              </section>

              <aside className="side-column">
                <section className="focus-card">
                  <div className="focus-top"><span className="focus-icon">✦</span><span>YOUR FOCUS</span></div>
                  <h2>Progress starts with a plan.</h2>
                  <p>Break your workload into small steps and make space for the things that matter.</p>
                  <div className="focus-progress"><div><span>Tasks completed</span><strong>{stats.total ? Math.round((stats.completed / stats.total) * 100) : 0}%</strong></div><div className="progress-track"><span style={{ width: `${stats.total ? (stats.completed / stats.total) * 100 : 0}%` }} /></div></div>
                </section>
                <section className="panel upcoming-panel">
                  <div className="panel-heading compact-heading"><div><p className="eyebrow">COMING UP</p><h2>Next deadlines</h2></div><button className="text-button" onClick={() => setActiveSection("calendar")}>Calendar</button></div>
                  {upcomingTasks.map((task) => (
                    <div className="upcoming-item" key={task._id}><span className={`upcoming-marker ${getTaskStatus(task, now) === "Overdue" ? "overdue-marker" : ""}`} /><div><strong>{task.title}</strong><span>{displayDate(task.dueDate, task.dueTime)}</span></div></div>
                  ))}
                  {!upcomingTasks.length && <p className="upcoming-empty">{deadlineReminders.length ? "No other upcoming deadlines right now." : "No upcoming deadlines. Add a due date to a task to see it here."}</p>}
                </section>
              </aside>
            </div>
          )}
          <footer className="page-footer">A little progress each day adds up to big results.</footer>
        </div>
      </main>
    </div>
    {editingId && (
      <div className="modal-backdrop">
        <section className="edit-task-modal" role="dialog" aria-modal="true" aria-labelledby="edit-task-heading" ref={dialogRef} tabIndex={-1}>
          <div className="modal-header">
            <div>
              <p className="eyebrow">UPDATE TASK DETAILS</p>
              <h2 id="edit-task-heading">Edit Task</h2>
            </div>
            <button className="modal-close-button" type="button" aria-label="Close edit task" title="Close"
              onClick={cancelEdit} disabled={isSaving}>
              <Icon name="close" />
            </button>
          </div>
          <p className="modal-description">Update the existing task. Your changes will be saved to your task list.</p>
          {taskForm}
        </section>
      </div>
    )}
    </>
  );
}

export default App;
