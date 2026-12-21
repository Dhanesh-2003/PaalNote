import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  LayoutDashboard,
  Truck,
  Users,
  ScanText,
  ReceiptIndianRupee,
  TrendingUp,
  Settings,
  HelpCircle,
  Mic,
  MicOff,
  CheckCircle2,
  Camera,
  FileSpreadsheet,
  Inbox,
  Pencil,
  Trash2,
  Eye,
  Ban,
  Download,
  FileText,
  X,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import api, { dedupedGet } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import SidebarShell from "../../components/SidebarShell";
import StatusBadge from "../../components/StatusBadge";
import { compressImageFile } from "../../utils/imageCompress";
import { STATE_OPTIONS, getDistrictsForState } from "../../constants/locations";
import { validateCreateFarmer } from "../../validations/farmerValidation";
import { validateMilkmanProfile, validateMilkPrice } from "../../validations/milkmanValidation";
import {
  validateAdvance,
  validateGenerateBill,
  validateMilkRecordEntry,
  validateVoiceCommand,
} from "../../validations/milkRecordValidation";

const getTodayStr = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const getSessionByTime = () => (new Date().getHours() < 12 ? "MORNING" : "EVENING");

const formatDisplayDate = (isoDate) => {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-");
  return y && m && d ? `${d}-${m}-${y}` : isoDate;
};

const isOlderThanTwoMonths = (isoDate) => {
  if (!isoDate) return false;
  const recDate = new Date(`${isoDate}T00:00:00`);
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - 2);
  cutoff.setHours(0, 0, 0, 0);
  return recDate < cutoff;
};

export default function MilkmanDashboard() {
  const { user, profile, logout, refreshSession } = useAuth();
  const { tab: routeTab } = useParams();
  const navigate = useNavigate();
  const tab = routeTab || "dashboard";
  const setTab = (nextTab) => navigate(`/milkman/${nextTab}`);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pwForm, setPwForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [pwSaving, setPwSaving] = useState(false);

  // Dashboard & Notifications
  const [analytics, setAnalytics] = useState(null);
  const [reminders, setReminders] = useState([]);
  const [requests, setRequests] = useState([]);

  // Farmers & Prices
  const [farmers, setFarmers] = useState([]);
  const [farmerSearch, setFarmerSearch] = useState("");
  const [farmerPage, setFarmerPage] = useState(1);
  const [farmerMeta, setFarmerMeta] = useState(null);
  const [reviewFarmer, setReviewFarmer] = useState(null);
  const [reviewFarmerPrices, setReviewFarmerPrices] = useState(null);
  const [newFarmer, setNewFarmer] = useState({
    farmerName: "",
    mobileNumber: "",
    village: "",
    district: "",
    state: "",
    pincode: "",
    cows: 0,
    goats: 0,
    expectedBillCycle: "MONTHLY",
  });
  const [priceForm, setPriceForm] = useState({ farmerId: "", cattleType: "COW", pricePerLitre: 40 });

  // Daily Collection + 30 Latest (10/page) + Filters + Update + Mic
  const [records, setRecords] = useState([]);
  const [colFilterDate, setColFilterDate] = useState("");
  const [colFilterSearch, setColFilterSearch] = useState("");
  const [colFilterSession, setColFilterSession] = useState("ALL");
  const [colPage, setColPage] = useState(1);
  const [colTotalRecords, setColTotalRecords] = useState(0);
  const [editingRecordId, setEditingRecordId] = useState(null);
  const [recForm, setRecForm] = useState({
    farmerId: "",
    date: getTodayStr(),
    session: getSessionByTime(),
    cattleType: "COW",
    quantityLitres: "",
  });
  const [listening, setListening] = useState(false);
  const [voiceText, setVoiceText] = useState("");

  // Reports (PDF & CSV)
  const [reportPreset, setReportPreset] = useState("MONTHLY");
  const [reportStart, setReportStart] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
  });
  const [reportEnd, setReportEnd] = useState(getTodayStr());
  const [reportFarmerId, setReportFarmerId] = useState("");
  const [reportSearch, setReportSearch] = useState("");
  const [reportData, setReportData] = useState({ rows: [], overallTotalLitres: 0, overallTotalAmount: 0 });

  // OCR & Reconciliation (3 modes)
  const [ocrSubmissions, setOcrSubmissions] = useState([]);
  const [selectedComparison, setSelectedComparison] = useState(null);
  const [selectedOcrFarmerPrices, setSelectedOcrFarmerPrices] = useState(null);
  const [generatingOcrBill, setGeneratingOcrBill] = useState(false);
  const [reconMode, setReconMode] = useState("COMPARE_OCR"); // COMPARE_OCR | STORED_ONLY | PHYSICAL_OCR_ONLY
  const [storedOnlyLogs, setStoredOnlyLogs] = useState([]);
  const [loadingStoredLogs, setLoadingStoredLogs] = useState(false);
  const [physicalRows, setPhysicalRows] = useState([]);
  const [physicalEdited, setPhysicalEdited] = useState(false);
  const [physicalEditedNote, setPhysicalEditedNote] = useState("");
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [brokenPhotoIndices, setBrokenPhotoIndices] = useState({});
  const [storedLogPage, setStoredLogPage] = useState(1);
 const [physicalOcrPage, setPhysicalOcrPage] = useState(1);

 const OCR_ROWS_PER_PAGE = 10;

  // Requests Reject Reason modal
  const [rejectTargetId, setRejectTargetId] = useState(null);
  const [rejectReasonInput, setRejectReasonInput] = useState("");
  const [storedBillForm, setStoredBillForm] = useState({
    farmerId: "",
    periodStart: new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10),
    periodEnd: getTodayStr(),
  });

  // Billing, Advances, Payments & Expenses
  const [bills, setBills] = useState([]);
  const [payMonthFilter, setPayMonthFilter] = useState("");
  const [paySearch, setPaySearch] = useState("");
  const [payStatusFilter, setPayStatusFilter] = useState("ALL");
  const [billForm, setBillForm] = useState({
    farmerId: "",
    periodStart: new Date(Date.now() - 10 * 86400000).toISOString().slice(0, 10),
    periodEnd: getTodayStr(),
  });
  const [advanceForm, setAdvanceForm] = useState({ farmerId: "", amount: "", reason: "" });
  const [expenses, setExpenses] = useState([]);
  const [expForm, setExpForm] = useState({ direction: "INCOMING", category: "MILK_SALE", amount: "", notes: "" });

  // Profile & Support
  const [profForm, setProfForm] = useState({
    name: profile?.name || "",
    businessName: profile?.businessName || "",
    street: profile?.address?.street || "",
    village: profile?.address?.village || "",
    district: profile?.address?.district || "",
    state: profile?.address?.state || "",
    pincode: profile?.address?.pincode || "",
    bankName: profile?.bankDetails?.bankName || "",
    accountNumber: profile?.bankDetails?.accountNumber || "",
    ifscCode: profile?.bankDetails?.ifscCode || "",
    upiId: profile?.bankDetails?.upiId || "",
  });
  const [tickets, setTickets] = useState([]);
  const [ticketForm, setTicketForm] = useState({ subject: "", message: "" });

  const loadHeaderAlerts = async () => {
    try {
      const [remRes, reqRes, ocrRes] = await Promise.all([
        dedupedGet("/notifications/bill-reminders"),
        dedupedGet("/requests"),
        dedupedGet("/ocr/incoming"),
      ]);
      setReminders(remRes.data.data || []);
      setRequests(reqRes.data.data || []);
      setOcrSubmissions(ocrRes.data.data || []);
    } catch {
      // silent background alerts
    }
  };

  const loadCollectionRecords = async (
    dateVal = colFilterDate,
    searchVal = colFilterSearch,
    sessionVal = colFilterSession,
    pageVal = colPage
  ) => {
    const rRes = await api.get("/milk-records", {
      params: {
        page: pageVal,
        limit: 10,
        date: dateVal || undefined,
        search: searchVal || undefined,
        session: sessionVal !== "ALL" ? sessionVal : undefined,
      },
    });
    const list = rRes.data.data || [];
    const total = Math.min(30, rRes.data.meta?.total ?? list.length);
    setRecords(list);
    setColTotalRecords(total);
  };

  const loadReportLedger = async (
    start = reportStart,
    end = reportEnd,
    farmerId = reportFarmerId,
    search = reportSearch
  ) => {
    const res = await api.get("/reports/milk-ledger", {
      params: {
        startDate: start || undefined,
        endDate: end || undefined,
        farmerId: farmerId || undefined,
        search: search || undefined,
      },
    });
    setReportData(res.data.data || { rows: [], overallTotalLitres: 0, overallTotalAmount: 0 });
  };

  const loadTabData = async (currentTab = tab) => {
    setError("");
    try {
      await loadHeaderAlerts();

      if (currentTab === "dashboard") {
        const anRes = await dedupedGet("/reports/milkman-dashboard");
        setAnalytics(anRes.data.data);
      } else if (currentTab === "collection") {
        const [fRes] = await Promise.all([
          dedupedGet("/farmers", { limit: 100, status: "ACTIVE" }),
          loadCollectionRecords(),
        ]);
        setFarmers(fRes.data.data || []);
      } else if (currentTab === "reports") {
        const [fRes] = await Promise.all([
          dedupedGet("/farmers", { limit: 100 }),
          loadReportLedger(),
        ]);
        setFarmers(fRes.data.data || []);
      } else if (currentTab === "farmers") {
        const fRes = await api.get("/farmers", {
          params: { page: farmerPage, limit: 10, search: farmerSearch || undefined },
        });
        setFarmers(fRes.data.data || []);
        setFarmerMeta(fRes.data.meta || null);
      } else if (currentTab === "requests") {
        const reqRes = await dedupedGet("/requests");
        setRequests(reqRes.data.data || []);
      } else if (currentTab === "ocr") {
        const [ocrRes, fRes] = await Promise.all([
          dedupedGet("/ocr/incoming"),
          dedupedGet("/farmers", { limit: 100, status: "ACTIVE" }),
        ]);
        const list = ocrRes.data.data || [];
        setOcrSubmissions(list);
        setFarmers(fRes.data.data || []);
        const firstPending = list.find((s) => s.status === "PENDING_REVIEW") || list[0];
        if (firstPending) {
          const [cmp, prRes] = await Promise.all([
            api.get(`/reconciliation/compare/${firstPending._id}`),
            api.get(`/milk-prices/farmer/${firstPending.farmerId._id}`).catch(() => null),
          ]);
          setSelectedComparison(cmp.data.data);
          setSelectedOcrFarmerPrices(prRes?.data?.data || null);
        } else {
          setSelectedComparison(null);
          setSelectedOcrFarmerPrices(null);
        }
      } else if (currentTab === "billing" || currentTab === "payments") {
        const [bRes, fRes, rqRes] = await Promise.all([
          dedupedGet("/billing", { limit: 100 }),
          dedupedGet("/farmers", { limit: 50, status: "ACTIVE" }),
          dedupedGet("/requests"),
        ]);
        setBills(bRes.data.data || []);
        setFarmers(fRes.data.data || []);
        setRequests(rqRes.data.data || []);
      } else if (currentTab === "expenses") {
        const [eRes, anRes] = await Promise.all([
          dedupedGet("/expenses"),
          dedupedGet("/reports/milkman-dashboard"),
        ]);
        setExpenses(eRes.data.data || []);
        setAnalytics(anRes.data.data);
      } else if (currentTab === "support") {
        const res = await dedupedGet("/support");
        setTickets(res.data.data || []);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadTabData(tab);
  }, [tab, farmerPage, colPage]);

  useEffect(() => {
    if (!selectedComparison?.submission) {
      setPhysicalRows([]);
      setPhysicalEdited(false);
      setPhysicalEditedNote("");
      setActivePhotoIndex(0);
      return;
    }
    const byDate = new Map();
    for (const c of selectedComparison.comparisons || []) {
      if (!byDate.has(c.date)) {
        byDate.set(c.date, { date: c.date, morningLitres: 0, eveningLitres: 0 });
      }
      const row = byDate.get(c.date);
      if (c.session === "MORNING") row.morningLitres = Number(c.ocrQty || 0);
      else row.eveningLitres = Number(c.ocrQty || 0);
    }
    setPhysicalRows(Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date)));
    setPhysicalEdited(false);
    setPhysicalEditedNote("");
    setActivePhotoIndex(0);
    setBrokenPhotoIndices({});
  }, [selectedComparison]);

  useEffect(() => {
    if (tab !== "ocr" || reconMode !== "STORED_ONLY" || !storedBillForm.farmerId) {
      setStoredOnlyLogs([]);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoadingStoredLogs(true);
      try {
        const res = await api.get("/milk-records", {
          params: { farmerId: storedBillForm.farmerId, limit: 120 },
        });
        if (cancelled) return;
        const map = new Map();
        for (const r of res.data.data || []) {
          if (
            (storedBillForm.periodStart && r.date < storedBillForm.periodStart) ||
            (storedBillForm.periodEnd && r.date > storedBillForm.periodEnd)
          ) {
            continue;
          }
          if (!map.has(r.date)) map.set(r.date, { date: r.date, morning: 0, evening: 0, amount: 0 });
          const item = map.get(r.date);
          if (r.session === "MORNING") item.morning += Number(r.quantityLitres || 0);
          else item.evening += Number(r.quantityLitres || 0);
          item.amount += Number(r.totalAmount || 0);
        }
        setStoredOnlyLogs(Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date)));
      } catch {
        if (!cancelled) setStoredOnlyLogs([]);
      } finally {
        if (!cancelled) setLoadingStoredLogs(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, reconMode, storedBillForm.farmerId, storedBillForm.periodStart, storedBillForm.periodEnd]);

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError("");
    if (pwForm.newPassword.length < 6) return setError("New password must be at least 6 characters");
    if (pwForm.newPassword !== pwForm.confirmPassword) return setError("Passwords do not match");

    setPwSaving(true);
    try {
      await api.post("/auth/change-password", {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      setNotice("Password reset successfully! Welcome to PaalNote.");
      setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      await refreshSession();
    } catch (err) {
      setError(err.message);
    } finally {
      setPwSaving(false);
    }
  };

  const handleVoiceMic = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError("Speech Recognition is not supported in this browser. Type your voice command instead.");
      return;
    }
    const recognition = new SpeechRec();
    recognition.lang = "en-IN";
    setListening(true);
    recognition.onresult = async (event) => {
      const transcript = event.results[0][0].transcript;
      setVoiceText(transcript);
      setListening(false);
      try {
        const res = await api.post("/milk-records/voice", {
          transcript,
          date: getTodayStr(),
          session: getSessionByTime(),
        });
        setNotice(
          `Voice saved (${res.data.data.record.session}): ${res.data.data.matchedFarmer.farmerName} — ${res.data.data.record.quantityLitres}L`
        );
        loadCollectionRecords();
      } catch (err) {
        setError(err.message);
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const handleManualVoiceSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const errMsg = validateVoiceCommand(voiceText);
    if (errMsg) return setError(errMsg);
    try {
      const res = await api.post("/milk-records/voice", {
        transcript: voiceText,
        date: getTodayStr(),
        session: getSessionByTime(),
      });
      setNotice(
        `Voice saved (${res.data.data.record.session}): ${res.data.data.matchedFarmer.farmerName} — ${res.data.data.record.quantityLitres}L`
      );
      setVoiceText("");
      loadCollectionRecords();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveRecord = async (e) => {
    e.preventDefault();
    setError("");
    const errMsg = validateMilkRecordEntry(recForm);
    if (errMsg) return setError(errMsg);
    try {
      if (editingRecordId) {
        await api.patch(`/milk-records/${editingRecordId}`, {
          date: recForm.date,
          session: recForm.session,
          cattleType: recForm.cattleType,
          quantityLitres: Number(recForm.quantityLitres),
        });
        setNotice("Milk record updated successfully!");
      } else {
        await api.post("/milk-records", {
          ...recForm,
          quantityLitres: Number(recForm.quantityLitres),
        });
        setNotice("Milk record saved successfully!");
      }
      setEditingRecordId(null);
      setRecForm({
        farmerId: "",
        date: getTodayStr(),
        session: getSessionByTime(),
        cattleType: "COW",
        quantityLitres: "",
      });
      loadCollectionRecords();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleApplyReportPreset = (preset) => {
    setReportPreset(preset);
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    let start = reportStart;
    let end = getTodayStr();

    if (preset === "MONTHLY") {
      start = `${y}-${m}-01`;
    } else if (preset === "1_TO_10") {
      start = `${y}-${m}-01`;
      end = `${y}-${m}-10`;
    } else if (preset === "1_TO_15") {
      start = `${y}-${m}-01`;
      end = `${y}-${m}-15`;
    }

    setReportStart(start);
    setReportEnd(end);
    if (preset !== "CALENDAR") {
      loadReportLedger(start, end, reportFarmerId, reportSearch);
    }
  };

  const handleDownloadCsv = () => {
    const headers = ["Date", "Farmer", "Morning (L)", "Evening (L)", "Rate (INR)", "Total (INR)"];
    const lines = [headers.join(",")];
    for (const r of reportData.rows) {
      lines.push(
        [
          formatDisplayDate(r.date),
          `"${String(r.farmerName).replace(/"/g, '""')}"`,
          r.morningLitres,
          r.eveningLitres,
          r.rate,
          r.totalAmount,
        ].join(",")
      );
    }
    lines.push(["OVERALL TOTAL", "", reportData.overallTotalLitres, "", "", reportData.overallTotalAmount].join(","));

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `paalnote-milk-report-${reportStart}-to-${reportEnd}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text(`${profile?.businessName || "PaalNote"} — Milk Collection Report`, 14, 16);
    doc.setFontSize(10);
    doc.text(`Period: ${formatDisplayDate(reportStart)} to ${formatDisplayDate(reportEnd)}`, 14, 23);

    autoTable(doc, {
      startY: 28,
      head: [["Date", "Farmer", "Morning (L)", "Evening (L)", "Rate (Rs)", "Total (Rs)"]],
      body: reportData.rows.map((r) => [
        formatDisplayDate(r.date),
        r.farmerName,
        r.morningLitres,
        r.eveningLitres,
        r.rate,
        r.totalAmount,
      ]),
      foot: [["OVERALL TOTAL", "", `${reportData.overallTotalLitres} L`, "", "", `Rs ${reportData.overallTotalAmount}`]],
    });

    doc.save(`paalnote-milk-report-${reportStart}-to-${reportEnd}.pdf`);
  };

  const handleCreateFarmer = async (e) => {
    e.preventDefault();
    setError("");
    const errMsg = validateCreateFarmer(newFarmer);
    if (errMsg) return setError(errMsg);
    try {
      await api.post("/farmers", {
        farmerName: newFarmer.farmerName,
        mobileNumber: newFarmer.mobileNumber,
        address: {
          village: newFarmer.village,
          district: newFarmer.district,
          state: newFarmer.state,
          pincode: newFarmer.pincode,
        },
        animalCounts: {
          cows: Number(newFarmer.cows),
          goats: Number(newFarmer.goats),
          buffaloes: 0,
        },
        expectedBillCycle: newFarmer.expectedBillCycle,
      });
      setNotice("Farmer created and approved for OTP login");
      setNewFarmer({
        farmerName: "",
        mobileNumber: "",
        village: "",
        district: "",
        state: "",
        pincode: "",
        cows: 0,
        goats: 0,
        expectedBillCycle: "MONTHLY",
      });
      loadTabData("farmers");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleOpenFarmerReview = async (farmer) => {
    setReviewFarmer(farmer);
    setReviewFarmerPrices(null);
    try {
      const res = await api.get(`/milk-prices/farmer/${farmer._id}`);
      setReviewFarmerPrices(res.data.data);
    } catch {
      setReviewFarmerPrices(null);
    }
  };

  const downloadBillPdf = (bill, farmerName) => {
    const doc = new jsPDF();
    doc.setFontSize(15);
    doc.text(`${profile?.businessName || "PaalNote Dairy"} — Farmer Milk Bill`, 14, 18);
    doc.setFontSize(10);
    doc.text(`Bill Number: ${bill.billNumber}`, 14, 26);
    doc.text(`Farmer: ${farmerName || "Farmer"}`, 14, 32);
    doc.text(`Period: ${formatDisplayDate(bill.periodStart)} to ${formatDisplayDate(bill.periodEnd)}`, 14, 38);
    autoTable(doc, {
      startY: 45,
      head: [["Total Litres", "Gross Amount", "Advance Deducted", "Net Payable", "Status"]],
      body: [[
        `${bill.totalLitres} L`,
        `Rs ${bill.grossAmount}`,
        `-Rs ${bill.advanceDeducted}`,
        `Rs ${bill.netPayable}`,
        bill.status,
      ]],
    });
    doc.save(`${bill.billNumber}.pdf`);
  };

  const handleOcrGeneratePdfBill = async (mode) => {
    if (generatingOcrBill) return;
    setError("");
    setGeneratingOcrBill(true);
    try {
      if (mode === "STORED_ONLY") {
        if (!storedBillForm.farmerId) return setError("Select a farmer for Direct Stored Logs billing");
        const res = await api.post("/billing/generate", {
          farmerId: storedBillForm.farmerId,
          periodStart: storedBillForm.periodStart,
          periodEnd: storedBillForm.periodEnd,
          sourceMode: "STORED_ONLY",
          usedOcr: false,
          reconciliationMatchPct: 100,
        });
        const farmerObj = farmers.find((f) => f._id === storedBillForm.farmerId);
        downloadBillPdf(res.data.data, farmerObj?.farmerName);
        setNotice("Bill generated from Stored Logs & PDF downloaded! View it in Billing.");
        loadTabData("ocr");
        return;
      }

      if (!selectedComparison) return setError("Select an incoming OCR submission first");
      const sub = selectedComparison.submission;
      const dates = (sub.entries || []).map((e) => e.date).sort();
      const periodStart = dates[0] || getTodayStr();
      const periodEnd = dates[dates.length - 1] || getTodayStr();

      if (mode === "COMPARE_OCR") {
        await api.post(`/reconciliation/${sub._id}/resolve`, { mode: "ACCEPT_OCR" });
      }

      const payload = {
        farmerId: sub.farmerId._id,
        periodStart,
        periodEnd,
        sourceMode: mode,
        submissionId: sub._id,
        usedOcr: true,
        reconciliationMatchPct: selectedComparison.matchPercentage,
      };

      if (mode === "PHYSICAL_OCR_ONLY") {
        payload.physicalEntries = physicalRows.flatMap((r) => [
          { date: r.date, session: "MORNING", quantityLitres: Number(r.morningLitres || 0) },
          { date: r.date, session: "EVENING", quantityLitres: Number(r.eveningLitres || 0) },
        ]);
        payload.wasEditedByMilkman = physicalEdited;
        payload.milkmanEditedNote = physicalEdited
          ? physicalEditedNote.trim() || "Milkman adjusted physical OCR litres before billing"
          : "";
      }

      const res = await api.post("/billing/generate", payload);

      downloadBillPdf(res.data.data, sub.farmerId?.farmerName);
      setNotice(
        `Bill ${res.data.data.billNumber} generated (${mode})${
          mode === "PHYSICAL_OCR_ONLY" && physicalEdited ? " & farmer notified of edits" : ""
        }! Sent to Billing.`
      );
      loadTabData("ocr");
    } catch (err) {
      setError(err.message);
    } finally {
      setGeneratingOcrBill(false);
    }
  };

  const handleFarmerAction = async (farmerId, action) => {
    setError("");
    try {
      if (action === "delete") {
        await api.delete(`/farmers/${farmerId}`);
        setNotice("Farmer deleted and login access removed");
      } else {
        await api.patch(`/farmers/${farmerId}/${action}`);
        setNotice(`Farmer ${action === "approve" ? "approved" : action === "suspend" ? "suspended (login restricted)" : "rejected"}`);
      }
      if (reviewFarmer?._id === farmerId) setReviewFarmer(null);
      loadTabData("farmers");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpdatePrice = async (e) => {
    e.preventDefault();
    setError("");
    const errMsg = validateMilkPrice(priceForm);
    if (errMsg) return setError(errMsg);
    try {
      await api.put("/milk-prices", {
        farmerId: priceForm.farmerId || null,
        cattleType: priceForm.cattleType,
        pricePerLitre: Number(priceForm.pricePerLitre),
      });
      setNotice("Milk price updated");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleResolveOcr = async (mode) => {
    if (!selectedComparison) return;
    setError("");
    try {
      await api.post(`/reconciliation/${selectedComparison.submission._id}/resolve`, { mode });
      setNotice(`Reconciliation applied (${mode})`);
      const cmp = await api.get(`/reconciliation/compare/${selectedComparison.submission._id}`);
      setSelectedComparison(cmp.data.data);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleGenerateBill = async (e) => {
    e.preventDefault();
    setError("");
    const errMsg = validateGenerateBill(billForm);
    if (errMsg) return setError(errMsg);
    try {
      await api.post("/billing/generate", {
        ...billForm,
        usedOcr: reconMode === "OCR",
        reconciliationMatchPct: selectedComparison?.matchPercentage ?? 100,
      });
      setNotice("Bill generated with automatic advance deduction");
      loadTabData("billing");
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePayBill = async (billId) => {
    setError("");
    try {
      await api.post("/payments/pay-bill", { billId, method: "UPI" });
      setNotice("Bill paid successfully");
      loadTabData("payments");
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePayAdvanceRequest = async (requestId) => {
    setError("");
    try {
      await api.post(`/requests/${requestId}/pay`);
      setNotice("Advance paid! It will deduct automatically from the farmer's next gross bill.");
      loadTabData("payments");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleGiveAdvance = async (e) => {
    e.preventDefault();
    setError("");
    const errMsg = validateAdvance(advanceForm);
    if (errMsg) return setError(errMsg);
    try {
      await api.post("/advances", {
        farmerId: advanceForm.farmerId,
        amount: Number(advanceForm.amount),
        reason: advanceForm.reason || "Cash Advance",
      });
      setNotice("Advance recorded");
      setAdvanceForm({ farmerId: "", amount: "", reason: "" });
      loadTabData("billing");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError("");
    const errMsg = validateMilkmanProfile(profForm);
    if (errMsg) return setError(errMsg);
    try {
      await api.patch("/milkmen/profile/me", {
        name: profForm.name,
        businessName: profForm.businessName,
        address: {
          street: profForm.street,
          village: profForm.village,
          district: profForm.district,
          state: profForm.state,
          pincode: profForm.pincode,
        },
        bankDetails: {
          accountHolderName: profForm.name,
          bankName: profForm.bankName,
          accountNumber: profForm.accountNumber,
          ifscCode: profForm.ifscCode,
          upiId: profForm.upiId,
        },
      });
      setNotice("Profile & settlement settings saved");
      refreshSession();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUploadPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, { maxWidth: 512 });
      const fd = new FormData();
      fd.append("profilePhoto", compressed);
      await api.patch("/milkmen/profile/me", fd);
      setNotice("Profile photo updated");
      refreshSession();
    } catch (err) {
      setError(err.message);
    }
  };

  const pendingRequests = requests.filter((r) => r.status === "PENDING");
  const pendingOcrCount = ocrSubmissions.filter((s) => s.status === "PENDING_REVIEW").length;
  const headerNotifications = [
    ...pendingRequests.map((req) => ({
      id: `req-${req._id}`,
      title: `Farmer Request: ${req.farmerId?.farmerName || "Farmer"}`,
      subtitle: `${req.requestType.replace(/_/g, " ")} (₹${req.amount}) — ${req.description}`,
      badge: "REQUEST",
      onClick: () => setTab("requests"),
    })),
    ...reminders
      .filter((r) => r.isDueWithinTwoDays)
      .map((rem) => ({
        id: `rem-${rem.farmerId}`,
        title: `Bill Due: ${rem.farmerName}`,
        subtitle: `${rem.daysLeft <= 0 ? "Due Today" : `${rem.daysLeft}d left`} (${rem.expectedBillCycle})`,
        badge: "BILL",
        onClick: () => setTab("billing"),
      })),
  ];

  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "collection", label: "Daily Collection", icon: Truck },
    { id: "reports", label: "Reports (PDF/CSV)", icon: FileSpreadsheet },
    { id: "farmers", label: "Farmers & Approvals", icon: Users },
    { id: "requests", label: "Farmer Requests", icon: Inbox, badge: pendingRequests.length || null },
    { id: "ocr", label: "Paalnote & OCR", icon: ScanText, badge: pendingOcrCount || null },
    { id: "billing", label: "Billing & Advances", icon: ReceiptIndianRupee },
    { id: "payments", label: "Payments", icon: CheckCircle2 },
    { id: "expenses", label: "Revenue & Expenses", icon: TrendingUp },
    { id: "profile", label: "Profile Settings", icon: Settings },
    { id: "support", label: "Help & Support", icon: HelpCircle },
  ];

   const storedLogTotalPages = Math.max(
  1,
  Math.ceil(storedOnlyLogs.length / OCR_ROWS_PER_PAGE)
);

const physicalOcrTotalPages = Math.max(
  1,
  Math.ceil(physicalRows.length / OCR_ROWS_PER_PAGE)
);

const paginatedStoredLogs = storedOnlyLogs.slice(
  (storedLogPage - 1) * OCR_ROWS_PER_PAGE,
  storedLogPage * OCR_ROWS_PER_PAGE
);

const paginatedPhysicalRows = physicalRows.slice(
  (physicalOcrPage - 1) * OCR_ROWS_PER_PAGE,
  physicalOcrPage * OCR_ROWS_PER_PAGE
);

  return (
    <SidebarShell
      operatorName={profile?.name || "Milkman"}
      operatorSub={profile?.businessName || "Dairy Route"}
      navItems={navItems}
      activeTab={tab}
      onTabChange={setTab}
      onLogout={logout}
      notifications={headerNotifications}
      headerBreadcrumbs={`${profile?.businessName || "PaalNote"} > ${navItems.find((n) => n.id === tab)?.label || "Dashboard"}`}
      headerBadge={
        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-[#145d35]">
          ● {getSessionByTime()} SHIFT
        </span>
      }
    >
      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {/* Mandatory First-Login Password Reset Modal */}
      {user?.mustChangePassword && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleResetPassword}
            className="w-full max-w-md rounded-2xl bg-white border border-gray-200 p-6 shadow-xl space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[#111c16]">Reset Your Temporary Password</h2>
            <p className="text-xs text-gray-600">
              For security, please replace the temporary password sent after Admin approval before continuing.
            </p>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-1">Temporary Password *</label>
              <input
                type="password"
                required
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-1">New Password (min 6 chars) *</label>
              <input
                type="password"
                required
                minLength={6}
                value={pwForm.newPassword}
                onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-1">Confirm New Password *</label>
              <input
                type="password"
                required
                minLength={6}
                value={pwForm.confirmPassword}
                onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={pwSaving}
              className="w-full rounded-xl bg-[#145d35] py-2.5 text-xs font-semibold text-white hover:bg-[#0d4225] disabled:opacity-50"
            >
              {pwSaving ? "Updating Password..." : "Save New Password"}
            </button>
          </form>
        </div>
      )}

      {/* TAB 1: DASHBOARD (Clean Overview — No Notifications or Requests here) */}
      {tab === "dashboard" && (
        <div className="space-y-6">
          <h1 className="font-display text-2xl sm:text-3xl font-bold">Milkman Route Overview</h1>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white border border-gray-200 p-5">
              <div className="text-xs text-gray-500">Active Farmers</div>
              <div className="mt-1 text-3xl font-bold tabular-nums">{analytics?.activeFarmers ?? 0}</div>
            </div>
            <div className="rounded-2xl bg-white border border-gray-200 p-5">
              <div className="text-xs text-gray-500">Total Collected</div>
              <div className="mt-1 text-3xl font-bold tabular-nums">
                {(analytics?.totalLitresCollected ?? 0).toFixed(1)} L
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-gray-200 p-5">
              <div className="text-xs text-gray-500">Milk Ledger Value</div>
              <div className="mt-1 text-3xl font-bold tabular-nums text-[#145d35]">
                ₹{(analytics?.totalMilkValue ?? 0).toFixed(0)}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-gray-200 p-5">
            <h2 className="font-semibold text-sm mb-3">Top Farmers by Milk Volume</h2>
            {(analytics?.farmerRanking || []).length === 0 ? (
              <p className="text-xs text-gray-500">No milk collection data yet.</p>
            ) : (
              <div className="space-y-2.5">
                {analytics.farmerRanking.map((f, i) => (
                  <div
                    key={f._id || i}
                    className="flex items-center justify-between rounded-xl border border-gray-100 bg-gray-50 px-4 py-2.5 text-xs"
                  >
                    <span className="font-semibold">
                      #{i + 1} {f.farmerName} ({f.farmerCode})
                    </span>
                    <span className="font-bold text-[#145d35] tabular-nums">
                      {f.totalLitres.toFixed(1)} L • ₹{f.totalAmount.toFixed(0)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: DAILY COLLECTION (Current Date Default, Filters, Edit, AM/PM Auto Voice) */}
      {tab === "collection" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold">Daily Milk Collection</h1>
              <p className="text-xs text-gray-600">
                Showing {colFilterDate ? formatDisplayDate(colFilterDate) : "latest 30 recently added"} records (10 per page).
                Records older than 2 months are locked. Mic auto-detects <strong>{getSessionByTime()}</strong>.
              </p>
            </div>
            <button
              onClick={handleVoiceMic}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition ${
                listening ? "bg-red-600 animate-pulse" : "bg-[#145d35] hover:bg-[#0d4225]"
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {listening ? "Listening..." : `Mic Voice Entry (${getSessionByTime()})`}
            </button>
          </div>

          <form onSubmit={handleManualVoiceSubmit} className="flex gap-2 rounded-2xl bg-white border border-gray-200 p-3">
            <input
              value={voiceText}
              onChange={(e) => setVoiceText(e.target.value)}
              placeholder='Voice transcript or type command: e.g. "Kannan 5l" (auto-saves as current AM/PM shift)'
              className="flex-1 text-xs px-3 py-2 rounded-xl border border-gray-200"
            />
            <button
              type="submit"
              className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs font-semibold text-[#145d35]"
            >
              Parse &amp; Save Voice
            </button>
          </form>

          {/* Add / Update Milk Record Form */}
          <form onSubmit={handleSaveRecord} className="grid sm:grid-cols-6 gap-3 rounded-2xl bg-white border border-gray-200 p-4 items-end">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Active Farmer *</label>
              <select
                required
                disabled={Boolean(editingRecordId)}
                value={recForm.farmerId}
                onChange={(e) => setRecForm({ ...recForm, farmerId: e.target.value })}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white disabled:bg-gray-100"
              >
                <option value="">Select Active Farmer</option>
                {farmers.map((f) => (
                  <option key={f._id} value={f._id}>
                    {f.farmerName} ({f.farmerCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Date *</label>
              <input
                type="date"
                required
                value={recForm.date}
                onChange={(e) => setRecForm({ ...recForm, date: e.target.value })}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Shift (Auto AM/PM) *</label>
              <select
                value={recForm.session}
                onChange={(e) => setRecForm({ ...recForm, session: e.target.value })}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
              >
                <option value="MORNING">MORNING (AM)</option>
                <option value="EVENING">EVENING (PM)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Litres *</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                required
                placeholder="Litres"
                value={recForm.quantityLitres}
                onChange={(e) => setRecForm({ ...recForm, quantityLitres: e.target.value })}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
            </div>
            <div className="flex gap-1.5">
              <button
                type="submit"
                className="flex-1 rounded-xl bg-[#145d35] text-white text-xs font-semibold py-2.5 hover:bg-[#0d4225]"
              >
                {editingRecordId ? "Update" : "Add Entry"}
              </button>
              {editingRecordId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingRecordId(null);
                    setRecForm({
                      farmerId: "",
                      date: getTodayStr(),
                      session: getSessionByTime(),
                      cattleType: "COW",
                      quantityLitres: "",
                    });
                  }}
                  className="rounded-xl border border-gray-300 px-2.5 text-xs"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          {/* Collection Filter Bar */}
          <div className="grid sm:grid-cols-4 gap-3 rounded-2xl bg-white border border-gray-200 p-4 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Filter by Date</label>
              <input
                type="date"
                value={colFilterDate}
                onChange={(e) => {
                  setColFilterDate(e.target.value);
                  loadCollectionRecords(e.target.value, colFilterSearch, colFilterSession);
                }}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Search Farmer Name or ID</label>
              <input
                placeholder="e.g. Kannan or FM-101"
                value={colFilterSearch}
                onChange={(e) => setColFilterSearch(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Filter by Shift</label>
              <select
                value={colFilterSession}
                onChange={(e) => {
                  setColFilterSession(e.target.value);
                  loadCollectionRecords(colFilterDate, colFilterSearch, e.target.value);
                }}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
              >
                <option value="ALL">All Shifts</option>
                <option value="MORNING">MORNING</option>
                <option value="EVENING">EVENING</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => loadCollectionRecords(colFilterDate, colFilterSearch, colFilterSession)}
              className="rounded-xl bg-[#145d35] py-2.5 text-xs font-semibold text-white"
            >
              Apply Filter
            </button>
          </div>

          {/* Milk Records Table */}
          <div className="rounded-2xl bg-white border border-gray-200 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Date &amp; Shift</th>
                  <th className="px-4 py-3">Farmer</th>
                  <th className="px-4 py-3">Qty (L)</th>
                  <th className="px-4 py-3">Rate / L</th>
                  <th className="px-4 py-3">Total (₹)</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {records.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                      No milk records found for this date/filter.
                    </td>
                  </tr>
                ) : (
                  records.map((r) => (
                    <tr key={r._id}>
                      <td className="px-4 py-3 font-medium">
                        {formatDisplayDate(r.date)} • {r.session}
                      </td>
                      <td className="px-4 py-3">
                        {r.farmerId?.farmerName} ({r.farmerId?.farmerCode})
                      </td>
                      <td className="px-4 py-3 font-bold tabular-nums">{r.quantityLitres} L</td>
                      <td className="px-4 py-3 tabular-nums">₹{r.pricePerLitre}</td>
                      <td className="px-4 py-3 font-semibold text-[#145d35] tabular-nums">₹{r.totalAmount}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={r.source} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {isOlderThanTwoMonths(r.date) ? (
                          <span
                            title="Records older than 2 months cannot be edited"
                            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-gray-100 px-2.5 py-1 text-[11px] font-semibold text-gray-400 opacity-50 blur-[0.4px] cursor-not-allowed select-none"
                          >
                            Locked (&gt;2m)
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRecordId(r._id);
                              setRecForm({
                                farmerId: r.farmerId?._id || "",
                                date: r.date,
                                session: r.session,
                                cattleType: r.cattleType || "COW",
                                quantityLitres: r.quantityLitres,
                              });
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 text-[11px] font-semibold text-gray-700 hover:bg-gray-50"
                          >
                            <Pencil className="h-3 w-3" /> Edit
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* 10-Row Pagination (up to 30 latest records) */}
          <div className="flex items-center justify-between text-xs text-gray-600 bg-white border border-gray-200 rounded-2xl px-4 py-3">
            <span>
              Page {colPage} of {Math.max(1, Math.ceil(colTotalRecords / 10))} (Showing {records.length} of{" "}
              {colTotalRecords} latest records)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={colPage <= 1}
                onClick={() => setColPage((p) => p - 1)}
                className="rounded-lg border px-3 py-1 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={colPage >= Math.ceil(colTotalRecords / 10)}
                onClick={() => setColPage((p) => p + 1)}
                className="rounded-lg border px-3 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: REPORTS (Combined Morning + Evening Ledger, Filters, PDF & CSV Download) */}
      {tab === "reports" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold">Milk Ledger Reports &amp; Exports</h1>
              <p className="text-xs text-gray-600">
                Filter previous days by Monthly, 1–10 Days, 1–15 Days, Calendar, or Farmer and download PDF / CSV.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-800 hover:bg-gray-50"
              >
                <Download className="h-4 w-4" /> Download CSV
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#145d35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0d4225]"
              >
                <FileText className="h-4 w-4" /> Download PDF
              </button>
            </div>
          </div>

          {/* Filter Presets & Search */}
          <div className="rounded-2xl bg-white border border-gray-200 p-4 space-y-4">
            <div className="flex flex-wrap gap-2">
              {[
                { id: "MONTHLY", label: "Monthly Data" },
                { id: "1_TO_10", label: "1 to 10 Days" },
                { id: "1_TO_15", label: "1 to 15 Days" },
                { id: "CALENDAR", label: "Custom Calendar" },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleApplyReportPreset(p.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold border transition ${
                    reportPreset === p.id
                      ? "bg-[#145d35] text-white border-[#145d35]"
                      : "bg-gray-50 text-gray-700 border-gray-200"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid sm:grid-cols-5 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">From Date</label>
                <input
                  type="date"
                  value={reportStart}
                  onChange={(e) => setReportStart(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">To Date</label>
                <input
                  type="date"
                  value={reportEnd}
                  onChange={(e) => setReportEnd(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">Select Farmer</label>
                <select
                  value={reportFarmerId}
                  onChange={(e) => setReportFarmerId(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
                >
                  <option value="">All Farmers</option>
                  {farmers.map((f) => (
                    <option key={f._id} value={f._id}>
                      {f.farmerName} ({f.farmerCode})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">Search Name / ID</label>
                <input
                  placeholder="Search farmer..."
                  value={reportSearch}
                  onChange={(e) => setReportSearch(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => loadReportLedger(reportStart, reportEnd, reportFarmerId, reportSearch)}
                className="rounded-xl bg-[#145d35] py-2.5 text-xs font-semibold text-white"
              >
                Search Report
              </button>
            </div>
          </div>

          {/* Combined Morning + Evening Report Table */}
          <div className="rounded-2xl bg-white border border-gray-200 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Farmer</th>
                  <th className="px-4 py-3">Morning (L)</th>
                  <th className="px-4 py-3">Evening (L)</th>
                  <th className="px-4 py-3">Rate (₹)</th>
                  <th className="px-4 py-3">Total (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {reportData.rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                      No records found for this date range.
                    </td>
                  </tr>
                ) : (
                  reportData.rows.map((r, idx) => (
                    <tr key={`${r.date}-${r.farmerId}-${idx}`}>
                      <td className="px-4 py-3 font-medium tabular-nums">{formatDisplayDate(r.date)}</td>
                      <td className="px-4 py-3 font-semibold">{r.farmerName}</td>
                      <td className="px-4 py-3 tabular-nums">{r.morningLitres}</td>
                      <td className="px-4 py-3 tabular-nums">{r.eveningLitres}</td>
                      <td className="px-4 py-3 tabular-nums">{r.rate}</td>
                      <td className="px-4 py-3 font-bold text-[#145d35] tabular-nums">{r.totalAmount}</td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-emerald-50 border-t border-emerald-200 font-bold text-xs">
                <tr>
                  <td colSpan={2} className="px-4 py-3 text-[#145d35]">
                    OVERALL TOTAL ({reportData.rows.length} rows)
                  </td>
                  <td colSpan={2} className="px-4 py-3 tabular-nums">
                    {reportData.overallTotalLitres} L
                  </td>
                  <td className="px-4 py-3"></td>
                  <td className="px-4 py-3 text-[#145d35] tabular-nums text-sm">
                    ₹{reportData.overallTotalAmount}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: FARMERS, REVIEW, SUSPEND, DELETE & MILK PRICES */}
      {tab === "farmers" && (
        <div className="space-y-6">
          <h1 className="font-display text-2xl sm:text-3xl font-bold">Farmers, Review &amp; Milk Pricing</h1>

          <div className="grid lg:grid-cols-2 gap-6">
            <form onSubmit={handleCreateFarmer} className="rounded-2xl bg-white border border-gray-200 p-5 space-y-3">
              <h2 className="font-semibold text-sm">Create &amp; Approve Farmer</h2>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Farmer Name *</label>
                  <input
                    required
                    placeholder="Farmer Name"
                    value={newFarmer.farmerName}
                    onChange={(e) => setNewFarmer({ ...newFarmer, farmerName: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Mobile Number *</label>
                  <input
                    required
                    placeholder="10-digit mobile"
                    value={newFarmer.mobileNumber}
                    onChange={(e) => setNewFarmer({ ...newFarmer, mobileNumber: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">State *</label>
                  <select
                    required
                    value={newFarmer.state}
                    onChange={(e) => setNewFarmer({ ...newFarmer, state: e.target.value, district: "" })}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
                  >
                    <option value="">-- Select State --</option>
                    {STATE_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">District *</label>
                  <select
                    required
                    disabled={!newFarmer.state}
                    value={newFarmer.district}
                    onChange={(e) => setNewFarmer({ ...newFarmer, district: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white disabled:bg-gray-100"
                  >
                    <option value="">-- Select District --</option>
                    {getDistrictsForState(newFarmer.state).map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Village *</label>
                  <input
                    required
                    placeholder="Village"
                    value={newFarmer.village}
                    onChange={(e) => setNewFarmer({ ...newFarmer, village: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Pincode *</label>
                  <input
                    required
                    maxLength={6}
                    placeholder="6-digit pincode"
                    value={newFarmer.pincode}
                    onChange={(e) => setNewFarmer({ ...newFarmer, pincode: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Expected Bill Cycle *</label>
                  <select
                    value={newFarmer.expectedBillCycle}
                    onChange={(e) => setNewFarmer({ ...newFarmer, expectedBillCycle: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
                  >
                    <option value="WEEKLY">Weekly Bill</option>
                    <option value="EVERY_10_DAYS">10 Days Once</option>
                    <option value="EVERY_15_DAYS">15 Days Once</option>
                    <option value="MONTHLY">Monthly Bill</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <div className="w-1/2">
                    <label className="block text-[11px] font-semibold text-gray-600 mb-1">Cows</label>
                    <input
                      type="number"
                      min="0"
                      value={newFarmer.cows}
                      onChange={(e) => setNewFarmer({ ...newFarmer, cows: e.target.value })}
                      className="w-full rounded-xl border border-gray-300 px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div className="w-1/2">
                    <label className="block text-[11px] font-semibold text-gray-600 mb-1">Goats</label>
                    <input
                      type="number"
                      min="0"
                      value={newFarmer.goats}
                      onChange={(e) => setNewFarmer({ ...newFarmer, goats: e.target.value })}
                      className="w-full rounded-xl border border-gray-300 px-2.5 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#145d35] py-2.5 text-xs font-semibold text-white hover:bg-[#0d4225]"
              >
                Create &amp; Approve Farmer
              </button>
            </form>

            <form onSubmit={handleUpdatePrice} className="rounded-2xl bg-white border border-gray-200 p-5 space-y-3">
              <h2 className="font-semibold text-sm">Set Fixed Milk Price (Default or Per-Farmer)</h2>
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">Target Farmer</label>
                <select
                  value={priceForm.farmerId}
                  onChange={(e) => setPriceForm({ ...priceForm, farmerId: e.target.value })}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
                >
                  <option value="">All Farmers (Default Route Rate)</option>
                  {farmers.map((f) => (
                    <option key={f._id} value={f._id}>
                      {f.farmerName} ({f.farmerCode})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Cattle Type</label>
                  <select
                    value={priceForm.cattleType}
                    onChange={(e) => setPriceForm({ ...priceForm, cattleType: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
                  >
                    <option value="COW">COW MILK</option>
                    <option value="BUFFALO">BUFFALO MILK</option>
                    <option value="GOAT">GOAT MILK</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Price (₹ / Litre) *</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    placeholder="₹ / Litre"
                    value={priceForm.pricePerLitre}
                    onChange={(e) => setPriceForm({ ...priceForm, pricePerLitre: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#145d35] py-2.5 text-xs font-semibold text-white hover:bg-[#0d4225]"
              >
                Save Milk Price
              </button>
            </form>
          </div>

          {/* Search & Farmer List */}
          <div className="rounded-2xl bg-white border border-gray-200 p-4 space-y-4">
            <div className="flex gap-2">
              <input
                value={farmerSearch}
                onChange={(e) => setFarmerSearch(e.target.value)}
                placeholder="Search farmer by ID (FM-101), name, or mobile..."
                className="flex-1 rounded-xl border border-gray-300 px-3.5 py-2 text-xs"
              />
              <button
                onClick={() => loadTabData("farmers")}
                className="rounded-xl bg-[#145d35] px-4 py-2 text-xs font-semibold text-white"
              >
                Search
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 uppercase">
                  <tr>
                    <th className="px-3 py-2.5">Farmer ID &amp; Name</th>
                    <th className="px-3 py-2.5">Mobile</th>
                    <th className="px-3 py-2.5">Bill Cycle</th>
                    <th className="px-3 py-2.5">Advance Bal</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Review / Control</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {farmers.map((f) => (
                    <tr key={f._id}>
                      <td className="px-3 py-2.5 font-semibold">
                        {f.farmerCode} • {f.farmerName}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">{f.mobileNumber}</td>
                      <td className="px-3 py-2.5">{f.expectedBillCycle}</td>
                      <td className="px-3 py-2.5 tabular-nums font-semibold text-orange-600">
                        ₹{f.advanceBalance || 0}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={f.status} />
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex flex-wrap gap-1.5 justify-end">
                          <button
                            type="button"
                            onClick={() => handleOpenFarmerReview(f)}
                            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2 py-1 text-[11px] font-semibold text-gray-700 hover:bg-gray-50"
                          >
                            <Eye className="h-3 w-3" /> Review
                          </button>
                          {f.status !== "ACTIVE" && (
                            <button
                              type="button"
                              onClick={() => handleFarmerAction(f._id, "approve")}
                              className="rounded-lg bg-[#145d35] px-2.5 py-1 text-[11px] text-white font-semibold"
                            >
                              {f.status === "SUSPENDED" ? "Activate" : "Approve"}
                            </button>
                          )}
                          {f.status === "ACTIVE" && (
                            <button
                              type="button"
                              onClick={() => handleFarmerAction(f._id, "suspend")}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800"
                            >
                              <Ban className="h-3 w-3" /> Suspend
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleFarmerAction(f._id, "delete")}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3 w-3" /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {farmerMeta && (
              <div className="flex justify-between items-center text-xs text-gray-500 pt-2">
                <span>
                  Page {farmerMeta.page} of {farmerMeta.totalPages} ({farmerMeta.total} farmers)
                </span>
                <div className="flex gap-2">
                  <button
                    disabled={!farmerMeta.hasPrevPage}
                    onClick={() => setFarmerPage((p) => p - 1)}
                    className="rounded-lg border px-3 py-1 disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <button
                    disabled={!farmerMeta.hasNextPage}
                    onClick={() => setFarmerPage((p) => p + 1)}
                    className="rounded-lg border px-3 py-1 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Farmer Review Modal */}
          {reviewFarmer && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <div className="w-full max-w-lg rounded-2xl bg-white border border-gray-200 p-6 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                  <div>
                    <h3 className="font-display text-lg font-bold">
                      Farmer Review: {reviewFarmer.farmerName} ({reviewFarmer.farmerCode})
                    </h3>
                    <div className="mt-1">
                      <StatusBadge status={reviewFarmer.status} />
                    </div>
                  </div>
                  <button onClick={() => setReviewFarmer(null)} className="rounded-lg p-1.5 hover:bg-gray-100">
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-gray-500">Mobile:</span>{" "}
                    <strong className="tabular-nums">{reviewFarmer.mobileNumber}</strong>
                  </div>
                  <div>
                    <span className="text-gray-500">Bill Cycle:</span>{" "}
                    <strong>{reviewFarmer.expectedBillCycle}</strong>
                  </div>
                  <div className="col-span-2">
                    <span className="text-gray-500">Address:</span>{" "}
                    <strong>
                      {reviewFarmer.address?.village}, {reviewFarmer.address?.district}, {reviewFarmer.address?.state} -{" "}
                      {reviewFarmer.address?.pincode}
                    </strong>
                  </div>
                  <div>
                    <span className="text-gray-500">Cattle:</span>{" "}
                    <strong>
                      Cows: {reviewFarmer.animalCounts?.cows || 0}, Goats: {reviewFarmer.animalCounts?.goats || 0}
                    </strong>
                  </div>
                  <div>
                    <span className="text-gray-500">Advance Balance:</span>{" "}
                    <strong className="text-orange-600">₹{reviewFarmer.advanceBalance || 0}</strong>
                  </div>
                  <div className="col-span-2">
                    <span className="text-gray-500">Bank:</span>{" "}
                    <strong>
                      {reviewFarmer.bankDetails?.bankName || "—"} | {reviewFarmer.bankDetails?.accountNumber || "—"}
                    </strong>
                  </div>
                  <div className="col-span-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                    <span className="text-[10px] font-bold uppercase text-[#145d35] block mb-1">
                      Current Effective Milk Prices
                    </span>
                    {reviewFarmerPrices ? (
                      <div className="flex gap-4 text-xs font-semibold text-[#111c16] tabular-nums">
                        <span>Cow: ₹{reviewFarmerPrices.cowPrice}/L</span>
                        <span>Buffalo: ₹{reviewFarmerPrices.buffaloPrice}/L</span>
                        <span>Goat: ₹{reviewFarmerPrices.goatPrice}/L</span>
                      </div>
                    ) : (
                      <span className="text-gray-500">Loading farmer milk price...</span>
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                  {reviewFarmer.status !== "ACTIVE" ? (
                    <button
                      onClick={() => handleFarmerAction(reviewFarmer._id, "approve")}
                      className="rounded-xl bg-[#145d35] px-4 py-2 text-xs font-semibold text-white"
                    >
                      Approve / Activate
                    </button>
                  ) : (
                    <button
                      onClick={() => handleFarmerAction(reviewFarmer._id, "suspend")}
                      className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800"
                    >
                      Suspend Login Access
                    </button>
                  )}
                  <button
                    onClick={() => handleFarmerAction(reviewFarmer._id, "delete")}
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700"
                  >
                    Delete Farmer
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: DEDICATED FARMER REQUESTS FEATURE */}
      {tab === "requests" && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold">Farmer Requests &amp; Responses</h1>
            <p className="text-xs text-gray-600">
              Review and respond to advance money, cattle feed, and medical help requests from your farmers.
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-gray-200 p-5">
            {requests.length === 0 ? (
              <p className="text-xs text-gray-500 text-center py-6">No farmer requests submitted yet.</p>
            ) : (
              <div className="space-y-3">
                {requests.map((req) => (
                  <div
                    key={req._id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs"
                  >
                    <div>
                      <div className="font-bold text-sm text-[#111c16]">
                        {req.farmerId?.farmerName} ({req.farmerId?.farmerCode}) — {req.requestType.replace(/_/g, " ")}
                      </div>
                      <div className="mt-1 text-gray-700">{req.description}</div>
                      <div className="mt-1 text-gray-500">
                        Amount: <strong className="tabular-nums">₹{req.amount || 0}</strong> •{" "}
                        {new Date(req.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    {req.status === "PENDING" ? (
                      <div className="flex gap-2">
                        <button
                          onClick={async () => {
                            try {
                              await api.patch(`/requests/${req._id}/status`, { status: "APPROVED" });
                              setNotice("Request approved! Navigating to Billing...");
                              setTab("billing");
                            } catch (err) {
                              setError(err.message);
                            }
                          }}
                          className="rounded-xl bg-[#145d35] px-4 py-2 text-white font-semibold"
                        >
                          Approve →
                        </button>
                        <button
                          onClick={() => {
                            setRejectTargetId(req._id);
                            setRejectReasonInput("");
                          }}
                          className="rounded-xl border border-red-200 bg-white px-4 py-2 text-red-600 font-semibold"
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <div className="text-right">
                        <StatusBadge status={req.status} />
                        {req.rejectReason && (
                          <div className="mt-1 text-[11px] text-red-600">Reason: {req.rejectReason}</div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {rejectTargetId && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <div className="w-full max-w-md rounded-2xl bg-white border border-gray-200 p-6 shadow-xl space-y-4">
                <h3 className="font-display text-lg font-bold">Reject Farmer Request</h3>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">Reject Reason *</label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Enter reason for rejecting this request..."
                    value={rejectReasonInput}
                    onChange={(e) => setRejectReasonInput(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setRejectTargetId(null)}
                    className="rounded-xl border border-gray-300 px-4 py-2 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!rejectReasonInput.trim()) return setError("Please enter a reject reason");
                      try {
                        await api.patch(`/requests/${rejectTargetId}/status`, {
                          status: "REJECTED",
                          rejectReason: rejectReasonInput.trim(),
                        });
                        setRejectTargetId(null);
                        setNotice("Request rejected with reason.");
                        loadTabData("requests");
                      } catch (err) {
                        setError(err.message);
                      }
                    }}
                    className="rounded-xl bg-red-600 px-5 py-2 text-xs font-semibold text-white"
                  >
                    Confirm Reject
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 6: PAALNOTE & OCR RECONCILIATION (3 Billing Modes + Morning/Evening Compare + PDF Bill) */}
      {tab === "ocr" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold">Paalnote &amp; OCR Billing Workbench</h1>
              <p className="text-xs text-gray-600">
                Compare Stored Logs vs Physical OCR (Date | Morning | Evening), or generate direct bills and export PDF.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTab("billing")}
              className="rounded-xl border border-[#145d35] px-4 py-2 text-xs font-semibold text-[#145d35] hover:bg-emerald-50"
            >
              Go to Billing &amp; Advances →
            </button>
          </div>

          {/* 3 Mode Selector Cards */}
          <div className="grid md:grid-cols-3 gap-4">
            <button
              onClick={() => setReconMode("COMPARE_OCR")}
              className={`text-left rounded-2xl p-4 border transition ${
                reconMode === "COMPARE_OCR"
                  ? "bg-[#145d35] text-white border-[#145d35]"
                  : "bg-white text-gray-800 border-gray-200"
              }`}
            >
              <div className="text-[10px] font-bold uppercase opacity-80">MODE 01 • COMPARE</div>
              <div className="mt-1 font-semibold text-sm">1. Compare Stored Logs &amp; Physical OCR</div>
              <div className="mt-1 text-xs opacity-80">Side-by-side Morning/Evening audit + Generate PDF Bill</div>
            </button>

            <button
              onClick={() => setReconMode("STORED_ONLY")}
              className={`text-left rounded-2xl p-4 border transition ${
                reconMode === "STORED_ONLY"
                  ? "bg-[#145d35] text-white border-[#145d35]"
                  : "bg-white text-gray-800 border-gray-200"
              }`}
            >
              <div className="text-[10px] font-bold uppercase opacity-80">MODE 02 • STORED ONLY</div>
              <div className="mt-1 font-semibold text-sm">2. Direct Bill with Stored Logs Only</div>
              <div className="mt-1 text-xs opacity-80">Generate PDF bill from Milkman&apos;s stored logs only</div>
            </button>

            <button
              onClick={() => setReconMode("PHYSICAL_OCR_ONLY")}
              className={`text-left rounded-2xl p-4 border transition ${
                reconMode === "PHYSICAL_OCR_ONLY"
                  ? "bg-[#145d35] text-white border-[#145d35]"
                  : "bg-white text-gray-800 border-gray-200"
              }`}
            >
              <div className="text-[10px] font-bold uppercase opacity-80">MODE 03 • PHYSICAL DATA ONLY</div>
              <div className="mt-1 font-semibold text-sm">3. Direct Bill with Physical Data Only</div>
              <div className="mt-1 text-xs opacity-80">Generate PDF bill directly from Farmer&apos;s OCR slip</div>
            </button>
          </div>

          {/* MODE 02: Direct Bill with Stored Logs Only */}
          {reconMode === "STORED_ONLY" && (
            <div className="rounded-2xl bg-white border border-gray-200 p-6 space-y-4">
              <h2 className="font-semibold text-sm">Direct Bill with Stored Logs Only</h2>
              <div className="grid sm:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Select Farmer *</label>
                  <select
                    value={storedBillForm.farmerId}
                    onChange={(e) => setStoredBillForm({ ...storedBillForm, farmerId: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
                  >
                    <option value="">-- Select Farmer --</option>
                    {farmers.map((f) => (
                      <option key={f._id} value={f._id}>
                        {f.farmerName} ({f.farmerCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Period Start *</label>
                  <input
                    type="date"
                    value={storedBillForm.periodStart}
                    onChange={(e) => setStoredBillForm({ ...storedBillForm, periodStart: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Period End *</label>
                  <input
                    type="date"
                    value={storedBillForm.periodEnd}
                    onChange={(e) => setStoredBillForm({ ...storedBillForm, periodEnd: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleOcrGeneratePdfBill("STORED_ONLY")}
                  className="rounded-xl bg-[#145d35] py-2.5 text-xs font-semibold text-white hover:bg-[#0d4225]"
                >
                  Accept &amp; Generate PDF Bill
                </button>
              </div>

              {storedBillForm.farmerId && (
                <div className="rounded-xl border border-gray-200 overflow-x-auto">
                  <div className="bg-gray-50 px-4 py-2 text-[11px] font-bold uppercase text-gray-500 border-b">
                    Stored Logs Only ({storedOnlyLogs.length} days) — No OCR Comparison
                  </div>
                  {loadingStoredLogs ? (
                    <p className="p-4 text-xs text-gray-500">Loading stored logs...</p>
                  ) : storedOnlyLogs.length === 0 ? (
                    <p className="p-4 text-xs text-gray-500">No stored milk logs found for this farmer &amp; period.</p>
                  ) : (
                    <>
                      <table className="w-full text-left text-xs">
                        <thead className="bg-gray-50 border-b text-gray-500 uppercase">
                          <tr>
                            <th className="px-3 py-2">Date</th>
                            <th className="px-3 py-2">Morning (L)</th>
                            <th className="px-3 py-2">Evening (L)</th>
                            <th className="px-3 py-2">Total (L)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {storedOnlyLogs.map((d) => (
                            <tr key={d.date}>
                              <td className="px-3 py-2 tabular-nums">{formatDisplayDate(d.date)}</td>
                              <td className="px-3 py-2 font-semibold tabular-nums">{d.morning.toFixed(1)}</td>
                              <td className="px-3 py-2 font-semibold tabular-nums">{d.evening.toFixed(1)}</td>
                              <td className="px-3 py-2 font-bold text-[#145d35] tabular-nums">
                                {(d.morning + d.evening).toFixed(1)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-50/70 border-t border-emerald-200 px-4 py-2.5 text-xs">
                        <span className="font-semibold text-gray-700">
                          Total Litres:{" "}
                          <span className="font-bold text-[#145d35] tabular-nums">
                            {storedOnlyLogs.reduce((s, d) => s + d.morning + d.evening, 0).toFixed(1)} L
                          </span>
                        </span>
                        <span className="font-semibold text-gray-700">
                          Total Amount:{" "}
                          <span className="font-bold text-[#145d35] tabular-nums">
                            ₹{storedOnlyLogs.reduce((s, d) => s + Number(d.amount || 0), 0).toFixed(2)}
                          </span>
                        </span>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* MODE 01 & MODE 03: Incoming OCR Submissions + Date | Morning | Evening Comparison */}
          {reconMode !== "STORED_ONLY" && (
            <>
              {ocrSubmissions.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {ocrSubmissions.map((s) => (
                    <button
                      key={s._id}
                      type="button"
                      onClick={async () => {
                        const [cmp, prRes] = await Promise.all([
                          api.get(`/reconciliation/compare/${s._id}`),
                          api.get(`/milk-prices/farmer/${s.farmerId._id}`).catch(() => null),
                        ]);
                        setSelectedComparison(cmp.data.data);
                        setSelectedOcrFarmerPrices(prRes?.data?.data || null);
                        setStoredLogPage(1);
                        setPhysicalOcrPage(1);
                      }}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                        selectedComparison?.submission?._id === s._id
                          ? "bg-emerald-50 border-[#145d35] text-[#145d35]"
                          : "bg-white border-gray-200 text-gray-700"
                      }`}
                    >
                      {s.farmerId?.farmerName} ({s.farmerId?.farmerCode}) •{" "}
                      {s.status === "PENDING_REVIEW" ? "Unread" : s.status}
                    </button>
                  ))}
                </div>
              )}

              {selectedComparison ? (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-white border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="font-semibold text-base">
                        {selectedComparison.submission.farmerId?.farmerName}{" "}
                        <span className="text-xs text-gray-500">
                          ({selectedComparison.submission.farmerId?.farmerCode})
                        </span>
                      </div>
                      <div className="text-xs text-gray-500">
                        Matched {selectedComparison.matchedEntries} of {selectedComparison.totalCompared} entries
                        {selectedOcrFarmerPrices && (
                          <span className="ml-2 font-semibold text-[#145d35]">
                            • Current Price: Cow ₹{selectedOcrFarmerPrices.cowPrice}/L | Buffalo ₹
                            {selectedOcrFarmerPrices.buffaloPrice}/L
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2 text-sm font-bold text-[#145d35] tabular-nums">
                        {selectedComparison.matchPercentage}% OCR Match
                      </span>
                      <button
                        type="button"
                        disabled={
                          generatingOcrBill || selectedComparison.submission.status !== "PENDING_REVIEW"
                        }
                        title={
                          selectedComparison.submission.status !== "PENDING_REVIEW"
                            ? "Bill already generated for this submission"
                            : ""
                        }
                        onClick={() =>
                          handleOcrGeneratePdfBill(
                            reconMode === "PHYSICAL_OCR_ONLY" ? "PHYSICAL_OCR_ONLY" : "COMPARE_OCR"
                          )
                        }
                        className={`rounded-xl bg-[#145d35] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0d4225] disabled:opacity-40 ${
                          selectedComparison.submission.status !== "PENDING_REVIEW"
                            ? "blur-[0.4px] cursor-not-allowed"
                            : ""
                        }`}
                      >
                        {selectedComparison.submission.status !== "PENDING_REVIEW"
                          ? "Bill Already Generated"
                          : generatingOcrBill
                            ? "Generating PDF Bill..."
                            : reconMode === "PHYSICAL_OCR_ONLY"
                              ? "Accept Physical Data & Generate PDF Bill"
                              : "Accept Comparison & Generate PDF Bill"}
                      </button>
                    </div>
                  </div>

                  {/* Mode 01: 2-Column Side-by-Side | Mode 03: 1-Column Editable Physical Data + Raw Uploaded Photo */}
                  {reconMode === "PHYSICAL_OCR_ONLY" ? (() => {
                    const sub = selectedComparison.submission;
                    const rawPhotos = (
                      Array.isArray(sub.imageUrls) && sub.imageUrls.length > 0
                        ? sub.imageUrls
                        : sub.imageUrl
                          ? [sub.imageUrl]
                          : []
                    ).filter((u) => typeof u === "string" && u.trim() && !u.includes("manual-entry.webp"));
                    return (
                      <div className="grid lg:grid-cols-2 gap-4">
                        <div className="rounded-2xl bg-white border border-gray-200 p-4 overflow-x-auto space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-[11px] font-bold uppercase text-[#145d35]">
                              PHYSICAL OCR DATA (EDITABLE • 1 COLUMN)
                            </div>
                            {physicalEdited && (
                              <span className="rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-[10px] font-semibold">
                                Edited • Farmer will be notified
                              </span>
                            )}
                          </div>
                          {physicalEdited && (
                            <input
                              type="text"
                              placeholder="Optional note to farmer about your edit..."
                              value={physicalEditedNote}
                              onChange={(e) => setPhysicalEditedNote(e.target.value)}
                              className="w-full rounded-xl border border-amber-300 bg-amber-50/40 px-3 py-1.5 text-xs"
                            />
                          )}
                          <table className="w-full text-left text-xs">
                            <thead className="bg-gray-50 border-b text-gray-500 uppercase">
                              <tr>
                                <th className="px-3 py-2">Date</th>
                                <th className="px-3 py-2">Morning (L)</th>
                                <th className="px-3 py-2">Evening (L)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {paginatedPhysicalRows.map((d, idx) => {
                                const actualIdx = (physicalOcrPage - 1) * OCR_ROWS_PER_PAGE + idx;
                                return (
                                  <tr key={`ph-${d.date}`}>
                                    <td className="px-3 py-2 tabular-nums">{formatDisplayDate(d.date)}</td>
                                    <td className="px-3 py-1.5">
                                      <input
                                        type="number"
                                        step="0.1"
                                        min="0"
                                        value={d.morningLitres}
                                        onChange={(e) => {
                                          const val = parseFloat(e.target.value);
                                          setPhysicalRows((prev) =>
                                            prev.map((r, i) =>
                                              i === actualIdx
                                                ? { ...r, morningLitres: Number.isFinite(val) ? val : 0 }
                                                : r
                                            )
                                          );
                                          setPhysicalEdited(true);
                                        }}
                                        className="w-20 rounded-lg border border-gray-300 px-2 py-1 text-xs font-semibold tabular-nums"
                                      />
                                    </td>
                                    <td className="px-3 py-1.5">
                                      <input
                                        type="number"
                                        step="0.1"
                                        min="0"
                                        value={d.eveningLitres}
                                        onChange={(e) => {
                                          const val = parseFloat(e.target.value);
                                          setPhysicalRows((prev) =>
                                            prev.map((r, i) =>
                                              i === actualIdx
                                                ? { ...r, eveningLitres: Number.isFinite(val) ? val : 0 }
                                                : r
                                            )
                                          );
                                          setPhysicalEdited(true);
                                        }}
                                        className="w-20 rounded-lg border border-gray-300 px-2 py-1 text-xs font-semibold tabular-nums"
                                      />
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>

                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50/70 border border-emerald-200 px-3 py-2 text-xs">
                            {(() => {
                              const totalLitres = physicalRows.reduce(
                                (s, d) => s + Number(d.morningLitres || 0) + Number(d.eveningLitres || 0),
                                0
                              );
                              const rate = Number(selectedOcrFarmerPrices?.cowPrice || 0);
                              return (
                                <>
                                  <span className="font-semibold text-gray-700">
                                    Total Litres:{" "}
                                    <span className="font-bold text-[#145d35] tabular-nums">
                                      {totalLitres.toFixed(1)} L
                                    </span>
                                  </span>
                                  <span className="font-semibold text-gray-700">
                                    Total Amount{rate > 0 ? ` (@ ₹${rate}/L)` : ""}:{" "}
                                    <span className="font-bold text-[#145d35] tabular-nums">
                                      ₹{(totalLitres * rate).toFixed(2)}
                                    </span>
                                  </span>
                                </>
                              );
                            })()}
                          </div>

                          <div className="flex items-center justify-between mt-3 text-xs text-gray-600">
                            <span>
                              Page {physicalOcrPage} of {physicalOcrTotalPages} (Showing{" "}
                              {paginatedPhysicalRows.length} of {physicalRows.length})
                            </span>

                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={physicalOcrPage <= 1}
                                onClick={() => setPhysicalOcrPage((p) => p - 1)}
                                className="rounded-lg border px-3 py-1 disabled:opacity-40"
                              >
                                Previous
                              </button>

                              <button
                                type="button"
                                disabled={physicalOcrPage >= physicalOcrTotalPages}
                                onClick={() => setPhysicalOcrPage((p) => p + 1)}
                                className="rounded-lg border px-3 py-1 disabled:opacity-40"
                              >
                                Next
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-2xl bg-white border border-gray-200 p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="text-[11px] font-bold uppercase text-gray-500">
                              RAW UPLOADED PHOTO ({rawPhotos.length})
                            </div>
                            {rawPhotos.length > 1 && (
                              <div className="flex items-center gap-2 text-xs">
                                <button
                                  type="button"
                                  onClick={() => setActivePhotoIndex((i) => Math.max(0, i - 1))}
                                  disabled={activePhotoIndex === 0}
                                  className="rounded-lg border px-2 py-1 disabled:opacity-40"
                                >
                                  Prev
                                </button>
                                <span>
                                  {activePhotoIndex + 1}/{rawPhotos.length}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setActivePhotoIndex((i) => Math.min(rawPhotos.length - 1, i + 1))}
                                  disabled={activePhotoIndex >= rawPhotos.length - 1}
                                  className="rounded-lg border px-2 py-1 disabled:opacity-40"
                                >
                                  Next
                                </button>
                              </div>
                            )}
                          </div>
                          {rawPhotos[activePhotoIndex] && !brokenPhotoIndices[activePhotoIndex] ? (
                            <img
                              src={rawPhotos[activePhotoIndex]}
                              alt="Uploaded farmer milk logbook"
                              onError={() =>
                                setBrokenPhotoIndices((prev) => ({ ...prev, [activePhotoIndex]: true }))
                              }
                              className="w-full max-h-[520px] object-contain rounded-xl border border-gray-200 bg-gray-50"
                            />
                          ) : (
                            <div className="rounded-xl border border-dashed border-gray-300 p-8 text-center text-xs text-gray-500">
                              No raw notebook photo attached to this submission (manual or unavailable entry).
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })() : (() => {
                    const byDate = new Map();
                    for (const c of selectedComparison.comparisons || []) {
                      if (!byDate.has(c.date)) {
                        byDate.set(c.date, {
                          date: c.date,
                          storedAm: 0,
                          storedPm: 0,
                          ocrAm: 0,
                          ocrPm: 0,
                        });
                      }
                      const row = byDate.get(c.date);
                      if (c.session === "MORNING") {
                        row.storedAm = c.storedQty;
                        row.ocrAm = c.ocrQty;
                      } else {
                        row.storedPm = c.storedQty;
                        row.ocrPm = c.ocrQty;
                      }
                    }
                    const dailyRows = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));

                    const paginatedStoredCompareRows = dailyRows.slice(
  (storedLogPage - 1) * OCR_ROWS_PER_PAGE,
  storedLogPage * OCR_ROWS_PER_PAGE
);

const paginatedPhysicalCompareRows = dailyRows.slice(
  (physicalOcrPage - 1) * OCR_ROWS_PER_PAGE,
  physicalOcrPage * OCR_ROWS_PER_PAGE
);

const totalComparePages = Math.max(
  1,
  Math.ceil(dailyRows.length / OCR_ROWS_PER_PAGE)
);
const ocrRate = Number(selectedOcrFarmerPrices?.cowPrice || 0);
const storedCompareTotalLitres = dailyRows.reduce((s, d) => s + d.storedAm + d.storedPm, 0);
const ocrCompareTotalLitres = dailyRows.reduce((s, d) => s + d.ocrAm + d.ocrPm, 0);

                    return (
                      <div className="grid lg:grid-cols-2 gap-4">
                        <div className="rounded-2xl bg-white border border-gray-200 p-4 overflow-x-auto">
                          <div className="text-[11px] font-bold uppercase text-gray-400 mb-2">
                            01 / STORED LOGS (MILKMAN)
                          </div>
                          <table className="w-full text-left text-xs">
                            <thead className="bg-gray-50 border-b text-gray-500 uppercase">
                              <tr>
                                <th className="px-3 py-2">Date</th>
                                <th className="px-3 py-2">Morning (L)</th>
                                <th className="px-3 py-2">Evening (L)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                             {paginatedStoredCompareRows.map((d) => (
                                <tr key={`st-${d.date}`}>
                                  <td className="px-3 py-2 tabular-nums">{formatDisplayDate(d.date)}</td>
                                  <td className="px-3 py-2 font-semibold tabular-nums">{d.storedAm}</td>
                                  <td className="px-3 py-2 font-semibold tabular-nums">{d.storedPm}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50/70 border border-emerald-200 px-3 py-2 text-xs">
                            <span className="font-semibold text-gray-700">
                              Total Litres:{" "}
                              <span className="font-bold text-[#145d35] tabular-nums">
                                {storedCompareTotalLitres.toFixed(1)} L
                              </span>
                            </span>
                            <span className="font-semibold text-gray-700">
                              Total Amount{ocrRate > 0 ? ` (@ ₹${ocrRate}/L)` : ""}:{" "}
                              <span className="font-bold text-[#145d35] tabular-nums">
                                ₹{(storedCompareTotalLitres * ocrRate).toFixed(2)}
                              </span>
                            </span>
                          </div>

                          <div className="flex items-center justify-between mt-3 text-xs text-gray-600">
                            <span>
                              Page {storedLogPage} of {totalComparePages} (Showing{" "}
                              {paginatedStoredCompareRows.length} of {dailyRows.length})
                            </span>

                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={storedLogPage <= 1}
                                onClick={() => setStoredLogPage((p) => p - 1)}
                                className="rounded-lg border px-3 py-1 disabled:opacity-40"
                              >
                                Previous
                              </button>

                              <button
                                type="button"
                                disabled={storedLogPage >= totalComparePages}
                                onClick={() => setStoredLogPage((p) => p + 1)}
                                className="rounded-lg border px-3 py-1 disabled:opacity-40"
                              >
                                Next
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-2xl bg-white border border-gray-200 p-4 overflow-x-auto">
                          <div className="text-[11px] font-bold uppercase text-[#145d35] mb-2">
                            02 / PHYSICAL DATA (FARMER OCR)
                          </div>
                          <table className="w-full text-left text-xs">
                            <thead className="bg-gray-50 border-b text-gray-500 uppercase">
                              <tr>
                                <th className="px-3 py-2">Date</th>
                                <th className="px-3 py-2">Morning (L)</th>
                                <th className="px-3 py-2">Evening (L)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {paginatedPhysicalCompareRows.map((d) => {
                                const diffAm = Math.abs(d.storedAm - d.ocrAm) > 0.01;
                                const diffPm = Math.abs(d.storedPm - d.ocrPm) > 0.01;
                                return (
                                  <tr
                                    key={`oc-${d.date}`}
                                    className={diffAm || diffPm ? "bg-yellow-50" : ""}
                                  >
                                    <td className="px-3 py-2 tabular-nums">{formatDisplayDate(d.date)}</td>
                                    <td className="px-3 py-2 font-semibold tabular-nums">{d.ocrAm}</td>
                                    <td className="px-3 py-2 font-semibold tabular-nums">{d.ocrPm}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50/70 border border-emerald-200 px-3 py-2 text-xs">
                            <span className="font-semibold text-gray-700">
                              Total Litres:{" "}
                              <span className="font-bold text-[#145d35] tabular-nums">
                                {ocrCompareTotalLitres.toFixed(1)} L
                              </span>
                            </span>
                            <span className="font-semibold text-gray-700">
                              Total Amount{ocrRate > 0 ? ` (@ ₹${ocrRate}/L)` : ""}:{" "}
                              <span className="font-bold text-[#145d35] tabular-nums">
                                ₹{(ocrCompareTotalLitres * ocrRate).toFixed(2)}
                              </span>
                            </span>
                          </div>

                          <div className="flex items-center justify-between mt-3 text-xs text-gray-600">
                            <span>
                              Page {physicalOcrPage} of {totalComparePages} (Showing{" "}
                              {paginatedPhysicalCompareRows.length} of {dailyRows.length})
                            </span>

                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={physicalOcrPage <= 1}
                                onClick={() => setPhysicalOcrPage((p) => p - 1)}
                                className="rounded-lg border px-3 py-1 disabled:opacity-40"
                              >
                                Previous
                              </button>

                              <button
                                type="button"
                                disabled={physicalOcrPage >= totalComparePages}
                                onClick={() => setPhysicalOcrPage((p) => p + 1)}
                                className="rounded-lg border px-3 py-1 disabled:opacity-40"
                              >
                                Next
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              ) : (
                <div className="rounded-2xl bg-white border border-gray-200 p-8 text-center text-sm text-gray-500">
                  No incoming OCR notebook slips yet. Switch to Mode 02 to generate a Direct Bill with Stored Logs Only.
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 7: BILLING & ADVANCES (Advance Approvals + Accepted Bills -> Ready to Pay link) */}
      {tab === "billing" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="font-display text-2xl sm:text-3xl font-bold">Billing &amp; Advance Approvals</h1>
            <button
              type="button"
              onClick={() => setTab("payments")}
              className="rounded-xl bg-[#145d35] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0d4225]"
            >
              Ready to Pay → Go to Payments
            </button>
          </div>

          {/* Approved Farmer Requests (Ready to Pay -> Deducts Automatically from Next Gross Bill) */}
          <div className="rounded-2xl bg-white border border-gray-200 p-5 space-y-3">
            <h2 className="font-semibold text-sm">
              Approved Requests &amp; Advance Money (Ready to Pay — Deducts from Next Gross Bill)
            </h2>
            {requests.filter((r) => r.status === "APPROVED").length === 0 ? (
              <p className="text-xs text-gray-500">No approved requests yet. Manage requests in Farmer Requests.</p>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {requests
                  .filter((r) => r.status === "APPROVED")
                  .map((req) => (
                    <div
                      key={req._id}
                      className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs flex justify-between items-center"
                    >
                      <div>
                        <div className="font-bold text-[#111c16]">
                          {req.farmerId?.farmerName} • {req.requestType?.replace(/_/g, " ")}
                        </div>
                        <div className="text-gray-600">{req.description}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-orange-600 tabular-nums">₹{req.amount || 0}</span>
                        <button
                          type="button"
                          onClick={() => setTab("payments")}
                          className="rounded-lg bg-[#145d35] px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          Ready to Pay →
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-white border border-gray-200 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Bill #</th>
                  <th className="px-4 py-3">Farmer</th>
                  <th className="px-4 py-3">Period</th>
                  <th className="px-4 py-3">Litres</th>
                  <th className="px-4 py-3">Gross</th>
                  <th className="px-4 py-3">Advance Deducted</th>
                  <th className="px-4 py-3">Net Payable</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {bills.map((b) => (
                  <tr key={b._id}>
                    <td className="px-4 py-3 font-semibold">{b.billNumber}</td>
                    <td className="px-4 py-3">{b.farmerId?.farmerName}</td>
                    <td className="px-4 py-3">
                      {b.periodStart} → {b.periodEnd}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{b.totalLitres} L</td>
                    <td className="px-4 py-3 tabular-nums">₹{b.grossAmount}</td>
                    <td className="px-4 py-3 tabular-nums text-orange-600">-₹{b.advanceDeducted}</td>
                    <td className="px-4 py-3 tabular-nums font-bold text-[#145d35]">₹{b.netPayable}</td>
                    <td className="px-4 py-3">
                      {b.status === "GENERATED" ? (
                        <button
                          onClick={() => setTab("payments")}
                          className="rounded-lg bg-[#145d35] px-3 py-1.5 text-white font-semibold"
                        >
                          Ready to Pay →
                        </button>
                      ) : (
                        <StatusBadge status={b.status} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 7B: PAYMENTS PAGE (Default Latest Incoming Bills + Approved Advances + Month Filter) */}
      {tab === "payments" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold">Payments (Latest Incoming Bills &amp; Advances)</h1>
            <span className="text-xs text-gray-500">
              {payMonthFilter ? `Filtered: ${payMonthFilter}` : "Showing all months • Latest incoming bills first"}
            </span>
          </div>

          {requests.filter((r) => r.status === "APPROVED").length > 0 && (
            <div className="rounded-2xl bg-white border border-emerald-200 p-5 space-y-3">
              <h2 className="font-semibold text-sm text-[#145d35]">
                Approved Farmer Requests (Ready to Pay — Deducts from Next Gross Bill)
              </h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {requests
                  .filter((r) => r.status === "APPROVED")
                  .map((req) => (
                    <div
                      key={req._id}
                      className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs flex justify-between items-center gap-2"
                    >
                      <div>
                        <div className="font-bold text-[#111c16]">
                          {req.farmerId?.farmerName} • {req.requestType?.replace(/_/g, " ")}
                        </div>
                        <div className="text-gray-600">{req.description}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handlePayAdvanceRequest(req._id)}
                        className="shrink-0 rounded-lg bg-[#145d35] px-3 py-1.5 text-white font-semibold hover:bg-[#0d4225]"
                      >
                        Pay Now (₹{req.amount || 0})
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          )}

          <div className="grid sm:grid-cols-4 gap-3 rounded-2xl bg-white border border-gray-200 p-4 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Filter by Month</label>
              <input
                type="month"
                value={payMonthFilter}
                onChange={(e) => setPayMonthFilter(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Search Farmer / Bill #</label>
              <input
                placeholder="Farmer name or BILL-..."
                value={paySearch}
                onChange={(e) => setPaySearch(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Bill Status</label>
              <select
                value={payStatusFilter}
                onChange={(e) => setPayStatusFilter(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
              >
                <option value="ALL">All Bills</option>
                <option value="GENERATED">Ready to Pay (Unpaid)</option>
                <option value="PAID">Paid</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => setPayMonthFilter("")}
              className="rounded-xl border border-gray-300 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            >
              Show All Months
            </button>
          </div>

          <div className="rounded-2xl bg-white border border-gray-200 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Bill #</th>
                  <th className="px-4 py-3">Farmer</th>
                  <th className="px-4 py-3">Period</th>
                  <th className="px-4 py-3">Net Payable</th>
                  <th className="px-4 py-3">Status / Pay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {bills
                  .filter((b) => {
                    if (payMonthFilter && !b.periodEnd?.startsWith(payMonthFilter) && !b.periodStart?.startsWith(payMonthFilter)) {
                      return false;
                    }
                    if (payStatusFilter !== "ALL" && b.status !== payStatusFilter) return false;
                    if (paySearch) {
                      const q = paySearch.toLowerCase();
                      const matchFarmer = b.farmerId?.farmerName?.toLowerCase().includes(q);
                      const matchBill = b.billNumber?.toLowerCase().includes(q);
                      if (!matchFarmer && !matchBill) return false;
                    }
                    return true;
                  })
                  .map((b) => (
                    <tr key={b._id}>
                      <td className="px-4 py-3 font-semibold">{b.billNumber}</td>
                      <td className="px-4 py-3">{b.farmerId?.farmerName}</td>
                      <td className="px-4 py-3">
                        {b.periodStart} → {b.periodEnd}
                      </td>
                      <td className="px-4 py-3 font-bold text-[#145d35] tabular-nums">₹{b.netPayable}</td>
                      <td className="px-4 py-3">
                        {b.status === "GENERATED" ? (
                          <button
                            onClick={() => handlePayBill(b._id)}
                            className="rounded-lg bg-[#145d35] px-4 py-1.5 text-white font-semibold"
                          >
                            Pay Bill (₹{b.netPayable})
                          </button>
                        ) : (
                          <StatusBadge status={b.status} />
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 8: REVENUE & EXPENSES */}
      {tab === "expenses" && (
        <div className="space-y-6">
          <h1 className="font-display text-2xl sm:text-3xl font-bold">Monthly Revenue &amp; Expense Tracker</h1>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.post("/expenses", { ...expForm, amount: Number(expForm.amount) });
              setExpForm({ ...expForm, amount: "", notes: "" });
              setNotice("Entry recorded successfully!");
              loadTabData("expenses");
            }}
            className="grid sm:grid-cols-5 gap-2.5 rounded-2xl bg-white border border-gray-200 p-4 items-end"
          >
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Direction *</label>
              <select
                value={expForm.direction}
                onChange={(e) => setExpForm({ ...expForm, direction: e.target.value })}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
              >
                <option value="INCOMING">INCOMING</option>
                <option value="OUTGOING">OUTGOING</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Category *</label>
              <select
                value={expForm.category}
                onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
              >
                <option value="MILK_SALE">Milk Sale</option>
                <option value="FARMER_PAYOUT">Farmer Payout</option>
                <option value="TRANSPORT">Transport</option>
                <option value="EQUIPMENT">Equipment</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Amount (₹) *</label>
              <input
                type="number"
                required
                placeholder="Amount (₹)"
                value={expForm.amount}
                onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Notes</label>
              <input
                placeholder="Notes"
                value={expForm.notes}
                onChange={(e) => setExpForm({ ...expForm, notes: e.target.value })}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
            </div>
            <button type="submit" className="rounded-xl bg-[#145d35] text-white text-xs font-semibold py-2.5">
              Record Entry
            </button>
          </form>

          <div className="rounded-2xl bg-white border border-gray-200 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Notes</th>
                  <th className="px-4 py-3">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {expenses.map((ex) => (
                  <tr key={ex._id}>
                    <td className="px-4 py-3">{ex.date}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={ex.direction === "INCOMING" ? "ACTIVE" : "VARIANCE"} />
                    </td>
                    <td className="px-4 py-3">{ex.category.replace(/_/g, " ")}</td>
                    <td className="px-4 py-3 text-gray-600">{ex.notes}</td>
                    <td className="px-4 py-3 font-bold tabular-nums">
                      {ex.direction === "INCOMING" ? "+" : "-"}₹{ex.amount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 10-Row Pagination (up to 30 latest records) */}
          <div className="flex items-center justify-between text-xs text-gray-600 bg-white border border-gray-200 rounded-2xl px-4 py-3">
            <span>
              Page {colPage} of {Math.max(1, Math.ceil(colTotalRecords / 10))} (Showing {records.length} of{" "}
              {colTotalRecords} latest records)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={colPage <= 1}
                onClick={() => setColPage((p) => p - 1)}
                className="rounded-lg border px-3 py-1 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={colPage >= Math.ceil(colTotalRecords / 10)}
                onClick={() => setColPage((p) => p + 1)}
                className="rounded-lg border px-3 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 9: PROFILE SETTINGS */}
      {tab === "profile" && (
        <div className="space-y-6">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#145d35]">
              OPERATOR PROFILE / MILKMANMODELS
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">Profile &amp; Settlement Settings</h1>
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            <div className="space-y-4">
              <div className="rounded-2xl bg-white border border-gray-200 p-6 text-center">
                <div className="relative mx-auto w-24 h-24 rounded-full bg-emerald-100 overflow-hidden flex items-center justify-center text-2xl font-bold text-[#145d35]">
                  {profile?.profilePhoto ? (
                    <img src={profile.profilePhoto} alt={profile.name} className="w-full h-full object-cover" />
                  ) : (
                    profile?.name?.[0] || "M"
                  )}
                </div>
                <h2 className="mt-3 font-display text-lg font-bold">{profile?.name}</h2>
                <span className="mt-1 inline-block rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-[11px] font-semibold text-[#145d35]">
                  ● Approved Milkman • {profile?.milkmanCode}
                </span>
                <div className="mt-4 rounded-xl bg-gray-50 border border-gray-200 p-3 text-left">
                  <div className="text-[10px] font-bold uppercase text-gray-400">REGISTERED BUSINESS NAME</div>
                  <div className="text-xs font-semibold mt-0.5">{profile?.businessName}</div>
                </div>
                <label className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-gray-50 py-2 text-xs font-semibold cursor-pointer hover:bg-gray-100">
                  <Camera className="h-4 w-4" />
                  Upload Profile Photo
                  <input type="file" accept="image/*" className="hidden" onChange={handleUploadPhoto} />
                </label>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="lg:col-span-2 space-y-5">
              <div className="rounded-2xl bg-white border border-gray-200 p-6 space-y-4">
                <h3 className="font-semibold text-sm">Personal &amp; Contact Details</h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="text-xs text-gray-500">Full Name</label>
                    <input
                      value={profForm.name}
                      onChange={(e) => setProfForm({ ...profForm, name: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs text-gray-500">
                      <span>Mobile Number</span>
                      <span className="text-emerald-700 font-semibold">● SMS Verified</span>
                    </div>
                    <input
                      disabled
                      value={profile?.phone || ""}
                      className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-100 px-3.5 py-2.5 text-sm text-gray-600"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Email Address</label>
                    <input
                      disabled
                      value={profile?.email || ""}
                      className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-100 px-3.5 py-2.5 text-sm text-gray-600"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs text-gray-500">Business Name</label>
                    <input
                      value={profForm.businessName}
                      onChange={(e) => setProfForm({ ...profForm, businessName: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-gray-200 p-6 space-y-4">
                <h3 className="font-semibold text-sm">Bank &amp; Settlement Details</h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-gray-500">Bank Name</label>
                    <input
                      value={profForm.bankName}
                      onChange={(e) => setProfForm({ ...profForm, bankName: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Account Number</label>
                    <input
                      value={profForm.accountNumber}
                      onChange={(e) => setProfForm({ ...profForm, accountNumber: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">IFSC Code</label>
                    <input
                      value={profForm.ifscCode}
                      onChange={(e) => setProfForm({ ...profForm, ifscCode: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">UPI ID</label>
                    <input
                      value={profForm.upiId}
                      onChange={(e) => setProfForm({ ...profForm, upiId: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#145d35] px-6 py-3 text-xs font-semibold text-white hover:bg-[#0d4225]"
                >
                  <CheckCircle2 className="h-4 w-4" /> Save Profile Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 10: HELP & SUPPORT */}
      {tab === "support" && (
        <div className="space-y-6">
          <h1 className="font-display text-2xl sm:text-3xl font-bold">Help &amp; Support</h1>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.post("/support", ticketForm);
              setTicketForm({ subject: "", message: "" });
              setNotice("Support ticket submitted");
              loadTabData("support");
            }}
            className="rounded-2xl bg-white border border-gray-200 p-5 space-y-3 max-w-2xl"
          >
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Subject *</label>
              <input
                required
                placeholder="Subject"
                value={ticketForm.subject}
                onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Message *</label>
              <textarea
                required
                rows={3}
                placeholder="Describe your issue..."
                value={ticketForm.message}
                onChange={(e) => setTicketForm({ ...ticketForm, message: e.target.value })}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
            </div>
            <button type="submit" className="rounded-xl bg-[#145d35] px-5 py-2 text-xs font-semibold text-white">
              Submit Ticket
            </button>
          </form>

          <div className="space-y-2 max-w-2xl">
            {tickets.map((t) => (
              <div key={t._id} className="rounded-xl bg-white border border-gray-200 p-4 text-xs">
                <div className="flex justify-between font-semibold">
                  <span>{t.subject}</span>
                  <StatusBadge status={t.status} />
                </div>
                <p className="mt-1 text-gray-600">{t.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </SidebarShell>
  );
}
