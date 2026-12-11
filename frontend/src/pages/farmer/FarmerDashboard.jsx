import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  LayoutDashboard,
  Droplets,
  ScanText,
  HeartPulse,
  TrendingUp,
  Settings,
  HelpCircle,
  Lock,
  Camera,
  Syringe,
  Plus,
  Pencil,
  Trash2,
} from "lucide-react";
import axios from "axios";
import api, { dedupedGet } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import SidebarShell from "../../components/SidebarShell";
import StatusBadge from "../../components/StatusBadge";
import { compressImageFile } from "../../utils/imageCompress";
import { validateTable } from "../../utils/tableValidator";
import { validateFarmerProfile } from "../../validations/farmerValidation";
import {
  validateAnimal,
  validateExpense,
  validateFarmerRequest,
  validateHealthRecord,
  validateSupportTicket,
} from "../../validations/cattleExpenseValidation";

const getCurrentMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const isMonthEnded = (monthStr) => {
  if (!/^\d{4}-\d{2}$/.test(monthStr || "")) return false;
  const [y, m] = monthStr.split("-").map(Number);
  const monthEnd = new Date(y, m, 0, 23, 59, 59, 999);
  return new Date() > monthEnd;
};

const formatDisplayDate = (isoDate) => {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-");
  return y && m && d ? `${d}-${m}-${y}` : isoDate;
};

export default function FarmerDashboard() {
  const { profile, logout, refreshSession } = useAuth();
  const { tab: routeTab } = useParams();
  const navigate = useNavigate();
  const tab = routeTab || "records";
  const setTab = (nextTab) => navigate(`/farmer/${nextTab}`);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Dashboard month selector
  const [dashMonth, setDashMonth] = useState(getCurrentMonth());

  // Monthly combined milk records (read-only) & sorting/pagination
  const [recMonth, setRecMonth] = useState(getCurrentMonth());
  const [monthlyData, setMonthlyData] = useState({
    rows: [],
    totalLitres: 0,
    totalGross: 0,
    advanceBalance: 0,
    currentPrices: { cowPrice: 38.5, buffaloPrice: 47.5 },
  });
  const [recPage, setRecPage] = useState(1);
  const [sortConfig, setSortConfig] = useState({ key: "date", dir: "asc" });
  const [acceptingBill, setAcceptingBill] = useState(false);
  const [reminders, setReminders] = useState([]);

  // Validation-first Gemini Image-to-Table OCR state (multi-photo)
  const [ocrMonth, setOcrMonth] = useState(getCurrentMonth());
  const [ocrImageFiles, setOcrImageFiles] = useState([]);
  const [ocrPreviewUrls, setOcrPreviewUrls] = useState([]);
  const [ocrImageUrls, setOcrImageUrls] = useState([]);
  const [ocrRows, setOcrRows] = useState([]);
  const [monthBilledInfo, setMonthBilledInfo] = useState({ alreadyBilled: false, bill: null });
  const [processingOcr, setProcessingOcr] = useState(false);
  const [showOcrConfirm, setShowOcrConfirm] = useState(false);
  const [sendingOcr, setSendingOcr] = useState(false);
  const [ocrList, setOcrList] = useState([]);

  // Cattle management
  const [animals, setAnimals] = useState([]);
  const [selectedAnimal, setSelectedAnimal] = useState(null);
  const [newAnimal, setNewAnimal] = useState({ name: "", type: "COW", tagNumber: "" });
  const [editingAnimalId, setEditingAnimalId] = useState(null);
  const [addingAnimal, setAddingAnimal] = useState(false);
  const [animalPhoto, setAnimalPhoto] = useState(null);
  const [healthForm, setHealthForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    recordType: "INJECTION",
    title: "",
    vetName: "",
    cost: 0,
  });

  // Revenue, Expenses, Bills & Requests
  const [analytics, setAnalytics] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [expForm, setExpForm] = useState({ category: "ANIMAL_FEED", amount: "", notes: "" });
  const [editingExpenseId, setEditingExpenseId] = useState(null);
  const [savingExpense, setSavingExpense] = useState(false);
  const [reqForm, setReqForm] = useState({ requestType: "ADVANCE_MONEY", amount: "", description: "" });
  const [sendingReq, setSendingReq] = useState(false);
  const [requests, setRequests] = useState([]);

  // Profile & Support
  const [profForm, setProfForm] = useState({
    farmerName: profile?.farmerName || "",
    expectedBillCycle: profile?.expectedBillCycle || "MONTHLY",
    bankName: profile?.bankDetails?.bankName || "",
    accountNumber: profile?.bankDetails?.accountNumber || "",
    ifscCode: profile?.bankDetails?.ifscCode || "",
    upiId: profile?.bankDetails?.upiId || "",
  });
  const [tickets, setTickets] = useState([]);
  const [ticketForm, setTicketForm] = useState({ subject: "", message: "" });

  const loadTab = async (current = tab) => {
    setError("");
    try {
      const remRes = await dedupedGet("/notifications/bill-reminders");
      setReminders(remRes.data.data || []);

      if (current === "dashboard") {
        const [mRes, anRes, ocrRes] = await Promise.all([
          api.get("/milk-records/my-monthly", { params: { month: dashMonth } }),
          api.get("/reports/farmer-dashboard", { params: { month: dashMonth } }),
          dedupedGet("/ocr/my"),
        ]);
        setMonthlyData(
          mRes.data.data || {
            rows: [],
            totalLitres: 0,
            totalGross: 0,
            advanceBalance: 0,
            currentPrices: { cowPrice: 38.5, buffaloPrice: 47.5 },
          }
        );
        setAnalytics(anRes.data.data);
        setOcrList(ocrRes.data.data || []);
      } else if (current === "records") {
        const res = await api.get("/milk-records/my-monthly", {
          params: { month: recMonth },
        });
        setMonthlyData(
          res.data.data || {
            rows: [],
            totalLitres: 0,
            totalGross: 0,
            advanceBalance: 0,
            currentPrices: { cowPrice: 38.5, buffaloPrice: 47.5 },
          }
        );
      } else if (current === "ocr") {
        const [ocrRes, billCheckRes] = await Promise.all([
          dedupedGet("/ocr/my"),
          api.get("/billing/check-month", { params: { month: ocrMonth } }),
        ]);
        setOcrList(ocrRes.data.data || []);
        setMonthBilledInfo(billCheckRes.data.data || { alreadyBilled: false, bill: null });
      } else if (current === "cattle") {
        const res = await dedupedGet("/animals");
        setAnimals(res.data.data?.animals || []);
      } else if (current === "revenue") {
        const [anRes, exRes, rqRes] = await Promise.all([
          dedupedGet("/reports/farmer-dashboard"),
          dedupedGet("/expenses"),
          dedupedGet("/requests"),
        ]);
        setAnalytics(anRes.data.data);
        setExpenses(exRes.data.data || []);
        setRequests(rqRes.data.data || []);
      } else if (current === "support") {
        const res = await dedupedGet("/support");
        setTickets(res.data.data || []);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadTab(tab);
  }, [tab, recMonth, ocrMonth, dashMonth]);

  const urgentReminder = reminders[0];
  const prices = monthlyData.currentPrices || { cowPrice: 38.5, buffaloPrice: 47.5 };

  // Sort & paginate monthly records
  const sortedRows = [...(monthlyData.rows || [])].sort((a, b) => {
    const { key, dir } = sortConfig;
    const mul = dir === "asc" ? 1 : -1;
    if (key === "date") return a.date.localeCompare(b.date) * mul;
    if (key === "morning") return (a.morningLitres - b.morningLitres) * mul;
    if (key === "evening") return (a.eveningLitres - b.eveningLitres) * mul;
    if (key === "total") return (a.totalAmount - b.totalAmount) * mul;
    return 0;
  });
  const recTotalPages = Math.max(1, Math.ceil(sortedRows.length / 10));
  const pagedMonthlyRows = sortedRows.slice((recPage - 1) * 10, recPage * 10);

  const toggleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      dir: prev.key === key && prev.dir === "asc" ? "desc" : "asc",
    }));
  };

  const handleAcceptReadyToBill = async () => {
    if (acceptingBill) return;
    setError("");
    setNotice("");
    setAcceptingBill(true);
    try {
      const res = await api.post("/billing/farmer-accept", { month: recMonth });
      setNotice(res.data.message);
      loadTab("records");
    } catch (err) {
      setError(err.message);
    } finally {
      setAcceptingBill(false);
    }
  };

  // Gemini Image-to-Table OCR handlers (Multi-photo batch)
  const handleSelectOcrFiles = (fileList) => {
    const selected = Array.from(fileList || []);
    if (selected.length === 0) return;
    setOcrImageFiles(selected);
    setOcrPreviewUrls(selected.map((f) => ({ name: f.name, url: URL.createObjectURL(f) })));
  };

  const handleExtractTable = async () => {
    if (ocrImageFiles.length === 0) {
      return setError("Please upload one or more logbook photos (JPG, PNG, WebP, HEIC)");
    }
    setError("");
    setNotice("");
    setProcessingOcr(true);
    try {
      const fd = new FormData();
      for (const file of ocrImageFiles) {
        fd.append("images", file);
      }
      const token = sessionStorage.getItem("paalnote_token");
      const res = await axios.post("/api/extract-table-batch", fd, {
        headers: {
          "Content-Type": "multipart/form-data",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const rows = (res.data?.data?.rows || []).map((r, i) => ({
        ...r,
        _uid: `row-${Date.now()}-${i}`,
        col_1_input: String(r.col_1),
        col_2_input: String(r.col_2),
      }));
      setOcrRows(rows);
      setOcrImageUrls(res.data?.data?.imageUrls || []);
      const flagged = rows.filter((r) => r.status === "Check Ink").length;
      setNotice(
        flagged > 0
          ? `Extracted ${rows.length} rows from ${ocrImageFiles.length} photo(s). ${flagged} row(s) flagged "Check Ink".`
          : `Extracted ${rows.length} verified rows from ${ocrImageFiles.length} photo(s)!`
      );
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "OCR extraction failed");
    } finally {
      setProcessingOcr(false);
    }
  };

  const handleCellChange = (uid, field, value) => {
    setOcrRows((prev) => {
      const updated = prev.map((r) => {
        if (r._uid !== uid) return r;
        if (field === "row") return { ...r, row: Number(value) };
        if (field === "col_1_input") return { ...r, col_1_input: value, col_1: value, needs_review: false, manualOverride: false };
        if (field === "col_2_input") return { ...r, col_2_input: value, col_2: value, needs_review: false, manualOverride: false };
        if (field === "status") {
          return {
            ...r,
            status: value,
            manualOverride: true,
            needs_review: value === "Check Ink",
            validation_reason: value === "Verified" ? null : r.validation_reason || "Marked Check Ink manually",
          };
        }
        return r;
      });
      const revalidated = validateTable(updated);
      return revalidated.map((vr, idx) => ({
        ...updated[idx],
        ...vr,
      }));
    });
  };

  const handleCellBlurNormalize = (uid, field) => {
    setOcrRows((prev) => {
      const updated = prev.map((r) => {
        if (r._uid !== uid) return r;
        return {
          ...r,
          col_1: r.col_1_input,
          col_2: r.col_2_input,
        };
      });
      const revalidated = validateTable(updated);
      return revalidated.map((vr, idx) => ({
        ...updated[idx],
        ...vr,
        col_1_input: field === "col_1_input" ? vr.col_1.toFixed(1) : updated[idx].col_1_input,
        col_2_input: field === "col_2_input" ? vr.col_2.toFixed(1) : updated[idx].col_2_input,
      }));
    });
  };

  const handleAddOcrRow = () => {
    const nextRowNum = ocrRows.length > 0 ? Math.max(...ocrRows.map((r) => Number(r.row) || 0)) + 1 : 1;
    setOcrRows((prev) => {
      const next = [
        ...prev,
        {
          _uid: `row-${Date.now()}`,
          row: nextRowNum,
          col_1: 0,
          col_2: 0,
          col_1_input: "0.0",
          col_2_input: "0.0",
          needs_review: false,
        },
      ];
      const revalidated = validateTable(next);
      return revalidated.map((vr, idx) => ({ ...next[idx], ...vr }));
    });
  };

  const handleDeleteOcrRow = (uid) => {
    setOcrRows((prev) => {
      const filtered = prev.filter((r) => r._uid !== uid);
      const revalidated = validateTable(filtered);
      return revalidated.map((vr, idx) => ({ ...filtered[idx], ...vr }));
    });
  };

  const ocrCol1Total = ocrRows.reduce((acc, r) => acc + Number(r.col_1 || 0), 0);
  const ocrCol2Total = ocrRows.reduce((acc, r) => acc + Number(r.col_2 || 0), 0);
  const unresolvedCheckInkCount = ocrRows.filter((r) => r.status === "Check Ink").length;

  const handleDownloadOcrCsv = () => {
    if (unresolvedCheckInkCount > 0) {
      setError(`Cannot export CSV: ${unresolvedCheckInkCount} row(s) still flagged "Check Ink". Resolve or override them first.`);
      return;
    }
    const headers = ["Row", "Column 1", "Column 2", "Status", "Validation Reason"];
    const lines = [headers.join(",")];
    for (const r of ocrRows) {
      lines.push([r.row, r.col_1.toFixed(1), r.col_2.toFixed(1), r.status, `"${r.validation_reason || ""}"`].join(","));
    }
    lines.push(["TOTAL", ocrCol1Total.toFixed(1), ocrCol2Total.toFixed(1), "", ""].join(","));
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `paalnote-ocr-${ocrMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmSendOcr = async () => {
    if (sendingOcr) return;
    setError("");
    setSendingOcr(true);
    try {
      const payloadRows = ocrRows.map((r) => ({
        day: Number(r.row),
        morningLiters: Number(r.col_1),
        eveningLiters: Number(r.col_2),
      }));
      await api.post("/ocr/submit", {
        month: ocrMonth,
        records: payloadRows,
        imageUrls: ocrImageUrls,
      });
      setShowOcrConfirm(false);
      setNotice("Validated OCR records sent to your Milkman successfully!");
      setOcrRows([]);
      setOcrImageFiles([]);
      setOcrPreviewUrls([]);
      setOcrImageUrls([]);
      loadTab("ocr");
    } catch (err) {
      setError(err.message);
    } finally {
      setSendingOcr(false);
    }
  };

  const handleAddAnimal = async (e) => {
    e.preventDefault();
    if (addingAnimal) return;
    setError("");
    setNotice("");
    const errMsg = validateAnimal(newAnimal);
    if (errMsg) return setError(errMsg);
    setAddingAnimal(true);
    try {
      const fd = new FormData();
      fd.append("name", newAnimal.name);
      fd.append("type", newAnimal.type);
      fd.append("tagNumber", newAnimal.tagNumber);
      if (animalPhoto) {
        const compressed = await compressImageFile(animalPhoto, { maxWidth: 700 });
        fd.append("photo", compressed);
      }
      if (editingAnimalId) {
        await api.patch(`/animals/${editingAnimalId}`, fd);
        setNotice("Animal updated successfully!");
      } else {
        await api.post("/animals", fd);
        setNotice("Animal card added successfully!");
      }
      setEditingAnimalId(null);
      setNewAnimal({ name: "", type: "COW", tagNumber: "" });
      setAnimalPhoto(null);
      loadTab("cattle");
    } catch (err) {
      setError(err.message);
    } finally {
      setAddingAnimal(false);
    }
  };

  const handleDeleteAnimal = async (animalId) => {
    setError("");
    setNotice("");
    try {
      await api.delete(`/animals/${animalId}`);
      if (selectedAnimal?._id === animalId) setSelectedAnimal(null);
      setNotice("Animal deleted successfully!");
      loadTab("cattle");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddHealth = async (e) => {
    e.preventDefault();
    if (!selectedAnimal) return;
    setError("");
    const errMsg = validateHealthRecord(healthForm);
    if (errMsg) return setError(errMsg);
    try {
      const res = await api.post(`/animals/${selectedAnimal._id}/health`, {
        ...healthForm,
        cost: Number(healthForm.cost),
      });
      setSelectedAnimal(res.data.data);
      setHealthForm({ ...healthForm, title: "", vetName: "", cost: 0 });
      setNotice("Injection / health record saved");
      loadTab("cattle");
    } catch (err) {
      setError(err.message);
    }
  };

  const navItems = [
    { id: "dashboard", label: "Farmer Dashboard", icon: LayoutDashboard },
    { id: "records", label: "My Milk Records", icon: Droplets },
    {
      id: "ocr",
      label: "Paalnote OCR",
      icon: ScanText,
      badge: urgentReminder?.isDueWithinTwoDays ? "2d Alert" : null,
    },
    { id: "cattle", label: "Cattle Management", icon: HeartPulse },
    { id: "revenue", label: "Revenue & Bills", icon: TrendingUp },
    { id: "profile", label: "Profile Settings", icon: Settings },
    { id: "support", label: "Help & Support", icon: HelpCircle },
  ];

  const milkmanEditedAlerts = ocrList
    .filter((s) => s.wasEditedByMilkman)
    .map((s) => ({
      id: `ocr-edit-${s._id}`,
      title: "Milkman Updated Physical OCR",
      subtitle: s.milkmanEditedNote || "Your Milkman adjusted your OCR submission before generating the bill.",
      badge: "OCR EDIT",
      onClick: () => setTab("ocr"),
    }));

  return (
    <SidebarShell
      operatorName={profile?.farmerName || "Farmer"}
      operatorSub={`${profile?.farmerCode || "FM"} • ${profile?.expectedBillCycle || "MONTHLY"}`}
      navItems={navItems}
      activeTab={tab}
      onTabChange={setTab}
      onLogout={logout}
      notifications={milkmanEditedAlerts}
      headerBreadcrumbs={`${profile?.milkmanId?.businessName || "PaalNote Union"} • Approved Farmer`}
      headerBadge={
        urgentReminder && (
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold border ${urgentReminder.isDueWithinTwoDays
                ? "bg-orange-50 text-orange-700 border-orange-200"
                : "bg-emerald-50 text-[#145d35] border-emerald-200"
              }`}
          >
            Bill Cycle: {urgentReminder.daysLeft <= 0 ? "Due Today" : `${urgentReminder.daysLeft}d left`}
          </span>
        )
      }
      footerCard={
        profile?.milkmanId && (
          <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs">
            <div className="text-[10px] font-bold uppercase text-gray-400">Assigned Milkman</div>
            <div className="font-semibold text-[#111c16] mt-0.5">{profile.milkmanId.name}</div>
            <div className="text-gray-500">{profile.milkmanId.phone}</div>
          </div>
        )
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

      {/* TAB: DEDICATED FARMER DASHBOARD (Month Calendar, Revenue, Expenses, Net Balance, Bar Graph & 3D Pie Chart) */}
      {tab === "dashboard" && (() => {
        const monthlyBars = [...(analytics?.milkSummary || [])].reverse();
        const maxBarIncome = Math.max(1, ...monthlyBars.map((m) => Number(m.milkIncome || 0)));
        const monthRevenue = Number(analytics?.monthRevenue ?? monthlyData.totalGross ?? 0);

        let healthTotal = 0;
        let feedTotal = 0;
        let otherTotal = 0;
        for (const row of analytics?.expensesByCategory || []) {
          if (row._id?.direction !== "OUTGOING") continue;
          if (row._id?.category === "ANIMAL_HEALTH") healthTotal += Number(row.total || 0);
          else if (row._id?.category === "ANIMAL_FEED") feedTotal += Number(row.total || 0);
          else otherTotal += Number(row.total || 0);
        }
        const totalOut = healthTotal + feedTotal + otherTotal;
        const netBalance = monthRevenue - totalOut;
        const pieData = [
          { label: "Animal Health", value: healthTotal, color: "#145d35", dark: "#0b381f" },
          { label: "Animal Feed", value: feedTotal, color: "#f59e0b", dark: "#b45309" },
          { label: "Other Expenses", value: otherTotal, color: "#64748b", dark: "#334155" },
        ];
        const safeTotal = totalOut > 0 ? totalOut : 1;
        let cumAngle = 0;
        const pieSlices = pieData.map((d) => {
          const angle = (d.value / safeTotal) * 2 * Math.PI;
          const start = cumAngle;
          cumAngle += angle;
          return { ...d, start, end: cumAngle };
        });

        const describeArc = (cx, cy, rx, ry, startAngle, endAngle) => {
          if (endAngle - startAngle <= 0.001) return "";
          if (endAngle - startAngle >= 2 * Math.PI - 0.001) {
            return `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
          }
          const x1 = cx + rx * Math.cos(startAngle);
          const y1 = cy + ry * Math.sin(startAngle);
          const x2 = cx + rx * Math.cos(endAngle);
          const y2 = cy + ry * Math.sin(endAngle);
          const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
          return `M ${cx} ${cy} L ${x1} ${y1} A ${rx} ${ry} 0 ${largeArc} 1 ${x2} ${y2} Z`;
        };

        return (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold">Farmer Analytics Dashboard</h1>
                <p className="text-xs text-gray-600 mt-1">
                  Select a month to view that month&apos;s revenue, expenses, net balance, and expense breakdown.
                </p>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                  Select Month (Calendar)
                </label>
                <input
                  type="month"
                  value={dashMonth}
                  onChange={(e) => setDashMonth(e.target.value)}
                  className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold"
                />
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-white border border-gray-200 p-4">
                <div className="text-[11px] font-bold uppercase text-gray-400">MONTH REVENUE ({dashMonth})</div>
                <div className="mt-1.5 text-2xl font-bold tabular-nums text-[#145d35]">₹{monthRevenue.toFixed(0)}</div>
              </div>
              <div className="rounded-2xl bg-white border border-gray-200 p-4">
                <div className="text-[11px] font-bold uppercase text-gray-400">CURRENT MILK PRICE</div>
                <div className="mt-1.5 text-lg font-bold tabular-nums">
                  Cow ₹{prices.cowPrice}/L
                </div>
                <div className="text-[11px] text-gray-500">Buffalo ₹{prices.buffaloPrice}/L</div>
              </div>
              <div className="rounded-2xl bg-white border border-gray-200 p-4">
                <div className="text-[11px] font-bold uppercase text-gray-400">MONTH EXPENSES ({dashMonth})</div>
                <div className="mt-1.5 text-2xl font-bold tabular-nums text-orange-600">₹{totalOut.toFixed(0)}</div>
              </div>
              <div className="rounded-2xl bg-white border border-gray-200 p-4">
                <div className="text-[11px] font-bold uppercase text-gray-400">NET BALANCE (REV − EXP)</div>
                <div className={`mt-1.5 text-2xl font-bold tabular-nums ${netBalance >= 0 ? "text-[#111c16]" : "text-red-600"}`}>
                  ₹{netBalance.toFixed(0)}
                </div>
              </div>
            </div>

            {/* Monthly Income Bar Graph + 3D Expense Pie Chart */}
            <div className="grid lg:grid-cols-2 gap-6">
              {/* Monthly Income Bar Graph */}
              <div className="rounded-2xl bg-white border border-gray-200 p-6">
                <h2 className="font-semibold text-sm mb-4">Monthly Income Bar Graph</h2>
                {monthlyBars.length === 0 ? (
                  <p className="text-xs text-gray-500 py-12 text-center">No monthly income data yet.</p>
                ) : (
                  <div className="flex items-end gap-3 h-52 pt-6 border-b border-gray-200">
                    {monthlyBars.map((m) => {
                      const pct = Math.max(8, Math.round((Number(m.milkIncome || 0) / maxBarIncome) * 100));
                      const isSelected = m._id === dashMonth;
                      return (
                        <div key={m._id} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                          <span className="text-[10px] font-bold text-[#145d35] tabular-nums">
                            ₹{Number(m.milkIncome || 0).toFixed(0)}
                          </span>
                          <div
                            style={{ height: `${pct}%` }}
                            className={`w-full max-w-[44px] rounded-t-xl transition-all ${
                              isSelected
                                ? "bg-gradient-to-t from-amber-600 to-amber-400 ring-2 ring-amber-300"
                                : "bg-gradient-to-t from-[#0d4225] to-[#1d7a47]"
                            }`}
                            title={`${m._id}: ₹${m.milkIncome} (${m.litres} L)`}
                          />
                          <span className={`text-[10px] font-medium ${isSelected ? "text-amber-700 font-bold" : "text-gray-500"}`}>
                            {m._id}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3D Expense Pie Chart */}
              <div className="rounded-2xl bg-white border border-gray-200 p-6">
                <h2 className="font-semibold text-sm mb-4">Expenses Breakdown — {dashMonth} (3D Pie Chart)</h2>
                {totalOut === 0 ? (
                  <p className="text-xs text-gray-500 py-12 text-center">No expenses logged for {dashMonth}.</p>
                ) : (
                  <div className="flex flex-col sm:flex-row items-center justify-around gap-4">
                    <svg viewBox="0 0 220 170" className="w-56 h-44 drop-shadow-md">
                      {pieSlices.map((s) => (
                        <path
                          key={`bot-${s.label}`}
                          d={describeArc(110, 92, 85, 58, s.start, s.end)}
                          fill={s.dark}
                        />
                      ))}
                      {pieSlices.map((s) => (
                        <path
                          key={`top-${s.label}`}
                          d={describeArc(110, 78, 85, 58, s.start, s.end)}
                          fill={s.color}
                          stroke="#ffffff"
                          strokeWidth="1.5"
                        />
                      ))}
                    </svg>
                    <div className="space-y-2.5 text-xs">
                      {pieData.map((d) => (
                        <div key={d.label} className="flex items-center gap-2.5">
                          <span className="h-3 w-3 rounded-sm shrink-0" style={{ backgroundColor: d.color }} />
                          <span className="text-gray-700 font-medium">{d.label}:</span>
                          <span className="font-bold tabular-nums">
                            ₹{d.value.toFixed(0)} ({Math.round((d.value / safeTotal) * 100)}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* TAB: MY VERIFIED MILK RECORDS */}
      {tab === "records" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold">My Verified Milk Records</h1>
              <p className="text-xs sm:text-sm text-gray-600 mt-1">
                Official ledger logged by Milkman {profile?.milkmanId?.name || ""}. Double-click table headers to sort.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Select Month</label>
                <input
                  type="month"
                  value={recMonth}
                  onChange={(e) => {
                    setRecMonth(e.target.value);
                    setRecPage(1);
                  }}
                  className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold"
                />
              </div>
              <button
                onClick={() => setTab("ocr")}
                className="mt-4 rounded-xl bg-[#145d35] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0d4225]"
              >
                Verify Slip via OCR
              </button>
            </div>
          </div>

          {/* TOP: Volume Summary & Estimated Settlement Statement (Dynamic by Month) */}
          <div className="grid md:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-white border border-gray-200 p-5">
              <div className="text-[11px] font-bold uppercase text-gray-400">VOLUME SUMMARY ({recMonth})</div>
              <div className="mt-2 text-3xl font-bold tabular-nums text-[#111c16]">
                {monthlyData.totalLitres.toFixed(1)} L
              </div>
              <div className="text-xs text-gray-500 mt-1">
                Across {monthlyData.rows.length} days • Cow ₹{prices.cowPrice}/L • Buffalo ₹{prices.buffaloPrice}/L
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-gray-200 p-5">
              <div className="text-[11px] font-bold uppercase text-gray-400">
                ESTIMATED SETTLEMENT STATEMENT ({recMonth})
              </div>
              <div className="mt-2 flex justify-between text-xs">
                <span>Gross Milk Value</span>
                <span className="font-bold tabular-nums">₹{monthlyData.totalGross.toFixed(2)}</span>
              </div>
              <div className="mt-1 flex justify-between text-xs text-orange-600">
                <span>Advance Balance</span>
                <span className="font-bold tabular-nums">-₹{monthlyData.advanceBalance || 0}</span>
              </div>
              <div className="mt-2 pt-2 border-t border-gray-100 flex justify-between text-sm font-bold text-[#145d35]">
                <span>Estimated Net</span>
                <span className="tabular-nums">
                  ₹{Math.max(0, monthlyData.totalGross - (monthlyData.advanceBalance || 0)).toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          {/* Read-Only Notice Banner */}
          <div className="rounded-xl border border-gray-200 bg-white px-4 py-3 flex items-center gap-3 text-xs text-gray-600">
            <Lock className="h-4 w-4 text-[#145d35] shrink-0" />
            <span>
              <strong>Certified Milkman Entry — View-only access.</strong> Double-click{" "}
              <strong>Date</strong> (1→30 / 30→1), <strong>Morning</strong>, <strong>Evening</strong>, or{" "}
              <strong>Total</strong> headers to sort.
            </span>
          </div>

          {/* Combined Table: Date | Farmer | Morning (L) | Evening (L) | Rate (₹) | Total (₹) */}
          <div className="rounded-2xl bg-white border border-gray-200 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 uppercase select-none">
                <tr>
                  <th
                    onDoubleClick={() => toggleSort("date")}
                    title="Double-click to sort 1→30 or 30→1"
                    className="px-4 py-3 cursor-pointer hover:text-[#145d35]"
                  >
                    Date {sortConfig.key === "date" ? (sortConfig.dir === "asc" ? "▲" : "▼") : ""}
                  </th>
                  <th className="px-4 py-3">Farmer</th>
                  <th
                    onDoubleClick={() => toggleSort("morning")}
                    title="Double-click to sort Morning litres"
                    className="px-4 py-3 cursor-pointer hover:text-[#145d35]"
                  >
                    Morning (L) {sortConfig.key === "morning" ? (sortConfig.dir === "asc" ? "▲" : "▼") : ""}
                  </th>
                  <th
                    onDoubleClick={() => toggleSort("evening")}
                    title="Double-click to sort Evening litres"
                    className="px-4 py-3 cursor-pointer hover:text-[#145d35]"
                  >
                    Evening (L) {sortConfig.key === "evening" ? (sortConfig.dir === "asc" ? "▲" : "▼") : ""}
                  </th>
                  <th className="px-4 py-3">Rate (₹)</th>
                  <th
                    onDoubleClick={() => toggleSort("total")}
                    title="Double-click to sort Total amount"
                    className="px-4 py-3 cursor-pointer hover:text-[#145d35]"
                  >
                    Total (₹) {sortConfig.key === "total" ? (sortConfig.dir === "asc" ? "▲" : "▼") : ""}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {pagedMonthlyRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                      No milk records logged for {recMonth}.
                    </td>
                  </tr>
                ) : (
                  pagedMonthlyRows.map((r) => (
                    <tr key={r.date}>
                      <td className="px-4 py-3 font-medium tabular-nums">{formatDisplayDate(r.date)}</td>
                      <td className="px-4 py-3 font-semibold">{r.farmerName}</td>
                      <td className="px-4 py-3 tabular-nums">{r.morningLitres}</td>
                      <td className="px-4 py-3 tabular-nums">{r.eveningLitres}</td>
                      <td className="px-4 py-3 tabular-nums">₹{r.rate}</td>
                      <td className="px-4 py-3 font-bold text-[#145d35] tabular-nums">₹{r.totalAmount}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination + Month-End Accept & Ready to Bill */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-gray-200 rounded-2xl px-4 py-3 text-xs">
            <span className="text-gray-600">
              Page {recPage} of {recTotalPages} ({sortedRows.length} days recorded)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={recPage <= 1}
                onClick={() => setRecPage((p) => p - 1)}
                className="rounded-lg border px-3 py-1 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={recPage >= recTotalPages}
                onClick={() => setRecPage((p) => p + 1)}
                className="rounded-lg border px-3 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>

            {isMonthEnded(recMonth) && sortedRows.length > 0 && (
              <button
                type="button"
                disabled={acceptingBill}
                onClick={handleAcceptReadyToBill}
                className="rounded-xl bg-[#145d35] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0d4225] disabled:opacity-50"
              >
                {acceptingBill ? "Submitting..." : "Accept This Record & Ready to Bill"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* TAB: VALIDATION-FIRST GEMINI IMAGE-TO-TABLE OCR */}
      {tab === "ocr" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold">Image-to-Table OCR (Validated)</h1>
              <p className="text-xs text-gray-600 mt-1">
                Powered by Gemini 2.5 Flash + Core Validation Engine. Edits auto-normalize (e.g. 4700 → 4.7) and re-validate in real time.
              </p>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Month &amp; Year *</label>
              <input
                type="month"
                value={ocrMonth}
                onChange={(e) => setOcrMonth(e.target.value)}
                className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold"
              />
            </div>
          </div>

          {urgentReminder?.isDueWithinTwoDays && (
            <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 text-xs font-medium text-orange-800">
              Reminder: Your next bill cycle is due in {urgentReminder.daysLeft} day(s). Upload your Paalnote notebook
              now for reconciliation!
            </div>
          )}

          {monthBilledInfo.alreadyBilled && (
            <div className="rounded-2xl border border-red-300 bg-red-50 p-4 text-xs font-semibold text-red-800">
              ⛔ You already generated the bill for <strong>{ocrMonth}</strong> ({monthBilledInfo.bill?.billNumber}).
              Uploading or sending duplicate OCR records for this month is blocked.
            </div>
          )}

          {/* Dropzone connected to POST /api/extract-table-batch */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (!monthBilledInfo.alreadyBilled) handleSelectOcrFiles(e.dataTransfer.files);
            }}
            className={`rounded-2xl bg-white border border-gray-200 p-6 space-y-4 ${monthBilledInfo.alreadyBilled ? "opacity-50 pointer-events-none select-none blur-[0.4px]" : ""
              }`}
          >
            <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-gray-300 p-6 cursor-pointer hover:bg-gray-50">
              <Camera className="h-8 w-8 text-[#145d35] mb-2" />
              <span className="text-sm font-semibold">
                {ocrImageFiles.length > 0
                  ? `${ocrImageFiles.length} photo(s) selected for ${ocrMonth}`
                  : "Drop or Click to Upload Multiple Logbook Photos (JPG, PNG, WebP, HEIC)"}
              </span>
              <span className="text-xs text-gray-500 mt-1">
                Upload all pages of the selected month&apos;s milk book (minimum 27–31 days required before sending)
              </span>
              <input
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.webp,.heic,.heif,image/*"
                className="hidden"
                onChange={(e) => handleSelectOcrFiles(e.target.files)}
              />
            </label>

            {ocrPreviewUrls.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {ocrPreviewUrls.map((p, idx) => (
                  <img
                    key={idx}
                    src={p.url}
                    alt={p.name}
                    className="h-24 w-24 rounded-xl border border-gray-200 object-cover"
                  />
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={ocrImageFiles.length === 0 || processingOcr}
                onClick={handleExtractTable}
                className="rounded-xl bg-[#145d35] px-6 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {processingOcr ? "Extracting & Validating..." : "Extract Table (Gemini OCR)"}
              </button>
              <button
                type="button"
                onClick={handleAddOcrRow}
                className="rounded-xl border border-gray-300 px-4 py-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                + Add Row
              </button>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold border ${ocrRows.length >= 27
                    ? "bg-emerald-50 text-[#145d35] border-emerald-200"
                    : "bg-amber-50 text-amber-800 border-amber-200"
                  }`}
              >
                Records: {ocrRows.length} / 27–31 days
              </span>
            </div>
          </div>

          {/* Editable Review Table */}
          {ocrRows.length > 0 && (
            <div className="space-y-4">
              {unresolvedCheckInkCount > 0 && (
                <div className="rounded-xl border border-yellow-300 bg-yellow-50 px-4 py-2.5 text-xs font-semibold text-yellow-900">
                  ⚠ {unresolvedCheckInkCount} row(s) flagged &ldquo;Check Ink&rdquo; (highlighted in yellow). Review and fix or override status before exporting.
                </div>
              )}

              <div className="rounded-2xl bg-white border border-gray-200 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 uppercase">
                    <tr>
                      <th className="px-4 py-3">Row</th>
                      <th className="px-4 py-3">Column 1</th>
                      <th className="px-4 py-3">Column 2</th>
                      <th className="px-4 py-3">Status &amp; Validation Reason</th>
                      <th className="px-4 py-3 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {ocrRows.map((r) => (
                      <tr
                        key={r._uid}
                        className={r.status === "Check Ink" ? "bg-yellow-50 border-l-4 border-l-yellow-400" : ""}
                      >
                        <td className="px-4 py-2">
                          <input
                            type="number"
                            value={r.row}
                            onChange={(e) => handleCellChange(r._uid, "row", e.target.value)}
                            className="w-16 rounded-lg border border-gray-300 bg-white px-2 py-1 text-xs tabular-nums"
                          />
                        </td>
                        <td className="px-4 py-2">
                          <input
                            type="text"
                            value={r.col_1_input ?? r.col_1}
                            onChange={(e) => handleCellChange(r._uid, "col_1_input", e.target.value)}
                            onBlur={() => handleCellBlurNormalize(r._uid, "col_1_input")}
                            className="w-24 rounded-lg border border-gray-300 bg-white px-2 py-1 text-xs tabular-nums"
                          />
                        </td>
                        <td className="px-4 py-2">
                          <input
                            type="text"
                            value={r.col_2_input ?? r.col_2}
                            onChange={(e) => handleCellChange(r._uid, "col_2_input", e.target.value)}
                            onBlur={() => handleCellBlurNormalize(r._uid, "col_2_input")}
                            className="w-24 rounded-lg border border-gray-300 bg-white px-2 py-1 text-xs tabular-nums"
                          />
                        </td>
                        <td className="px-4 py-2">
                          <div className="flex flex-col gap-1">
                            <select
                              value={r.status}
                              onChange={(e) => handleCellChange(r._uid, "status", e.target.value)}
                              title={r.validation_reason || "Verified"}
                              className={`w-32 rounded-lg border px-2 py-1 text-xs font-semibold ${r.status === "Check Ink"
                                  ? "border-yellow-400 bg-yellow-100 text-yellow-900"
                                  : "border-emerald-300 bg-emerald-50 text-emerald-800"
                                }`}
                            >
                              <option value="Verified">Verified</option>
                              <option value="Check Ink">Check Ink</option>
                            </select>
                            {r.validation_reason && (
                              <span className="text-[11px] text-amber-800">{r.validation_reason}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteOcrRow(r._uid)}
                            className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-bold text-red-600 hover:bg-red-50"
                            title="Delete row"
                          >
                            ✕
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-emerald-50 border-t border-emerald-200 font-bold text-xs">
                    <tr>
                      <td className="px-4 py-3 text-[#145d35]">TOTAL ({ocrRows.length} rows)</td>
                      <td className="px-4 py-3 tabular-nums text-[#145d35]">{ocrCol1Total.toFixed(1)}</td>
                      <td className="px-4 py-3 tabular-nums text-[#145d35]">{ocrCol2Total.toFixed(1)}</td>
                      <td colSpan={2} className="px-4 py-3 text-[#145d35] tabular-nums">
                        Combined: {(ocrCol1Total + ocrCol2Total).toFixed(1)} L
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleDownloadOcrCsv}
                  className="rounded-xl border border-gray-300 bg-white px-5 py-2.5 text-xs font-semibold text-gray-800 hover:bg-gray-50"
                >
                  Download CSV / Excel
                </button>

                {unresolvedCheckInkCount === 0 && ocrRows.length > 0 && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs font-bold text-[#145d35] tabular-nums">
                    ✓ All Rows Verified • Total Liters: {(ocrCol1Total + ocrCol2Total).toFixed(1)} L
                  </div>
                )}

                <button
                  type="button"
                  disabled={monthBilledInfo.alreadyBilled || ocrRows.length < 27 || unresolvedCheckInkCount > 0}
                  title={
                    monthBilledInfo.alreadyBilled
                      ? "Bill already generated for this month"
                      : ocrRows.length < 27
                        ? "Minimum 27 records required before sending to Milkman"
                        : ""
                  }
                  onClick={() => setShowOcrConfirm(true)}
                  className={`rounded-xl bg-[#145d35] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#0d4225] disabled:opacity-40 ${monthBilledInfo.alreadyBilled ? "blur-[0.4px] cursor-not-allowed" : ""
                    }`}
                >
                  {monthBilledInfo.alreadyBilled
                    ? "Already Billed"
                    : ocrRows.length < 27
                      ? `Send to Milkman (Need ${27 - ocrRows.length} more days)`
                      : "Send to Milkman"}
                </button>
              </div>
            </div>
          )}

          {/* Confirmation Modal */}
          {showOcrConfirm && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <div className="w-full max-w-md rounded-2xl bg-white border border-gray-200 p-6 shadow-xl space-y-4">
                <h3 className="font-display text-lg font-bold">Confirm Send OCR Records to Milkman</h3>
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs space-y-1.5">
                  <div>
                    Selected Month: <strong>{ocrMonth}</strong>
                  </div>
                  <div>
                    Total Rows: <strong>{ocrRows.length}</strong>
                  </div>
                  <div>
                    Grand Total: <strong className="tabular-nums">{(ocrCol1Total + ocrCol2Total).toFixed(1)} L</strong>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowOcrConfirm(false)}
                    className="rounded-xl border border-gray-300 px-4 py-2 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={sendingOcr}
                    onClick={handleConfirmSendOcr}
                    className="rounded-xl bg-[#145d35] px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {sendingOcr ? "Sending..." : "Confirm & Send"}
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-3">
            {ocrList.map((sub) => (
              <div key={sub._id} className="rounded-2xl bg-white border border-gray-200 p-4 text-xs">
                <div className="flex justify-between items-center mb-1">
                  <span className="font-semibold">
                    Submitted {new Date(sub.createdAt).toLocaleDateString()} • Confidence {sub.confidence}%
                  </span>
                  <StatusBadge status={sub.status} />
                </div>
                <div className="text-gray-600">{sub.entries?.length || 0} shift entries sent to Milkman</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: CATTLE MANAGEMENT (Cards with photo + name -> click for injection/health history) */}
      {tab === "cattle" && (
        <div className="space-y-6">
          <h1 className="font-display text-2xl sm:text-3xl font-bold">Cattle Management &amp; Health Cards</h1>

          <form onSubmit={handleAddAnimal} className="grid sm:grid-cols-5 gap-3 rounded-2xl bg-white border border-gray-200 p-4 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Animal Name *</label>
              <input
                required
                placeholder="e.g. Lakshmi"
                value={newAnimal.name}
                onChange={(e) => setNewAnimal({ ...newAnimal, name: e.target.value })}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Type *</label>
              <select
                value={newAnimal.type}
                onChange={(e) => setNewAnimal({ ...newAnimal, type: e.target.value })}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
              >
                <option value="COW">COW</option>
                <option value="GOAT">GOAT</option>
                <option value="BUFFALO">BUFFALO</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Tag Number</label>
              <input
                placeholder="Tag #"
                value={newAnimal.tagNumber}
                onChange={(e) => setNewAnimal({ ...newAnimal, tagNumber: e.target.value })}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Animal Photo</label>
              <label className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-gray-300 px-3 py-2 text-xs cursor-pointer">
                <Camera className="h-3.5 w-3.5" />
                <span>{animalPhoto ? "Photo Ready" : "Upload Photo"}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setAnimalPhoto(e.target.files?.[0] || null)}
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={addingAnimal}
              className="rounded-xl bg-[#145d35] text-white text-xs font-semibold py-2.5 disabled:opacity-50"
            >
              <Plus className="inline h-3.5 w-3.5 mr-1" />
              {addingAnimal ? "Saving..." : editingAnimalId ? "Update Animal" : "Add Animal"}
            </button>
          </form>

          {/* Animal Cards Grid */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {animals.map((a) => (
              <div
                key={a._id}
                onClick={() => setSelectedAnimal(a)}
                className={`cursor-pointer text-left rounded-2xl bg-white border p-4 transition hover:shadow-md ${selectedAnimal?._id === a._id ? "border-[#145d35] ring-2 ring-[#145d35]/20" : "border-gray-200"
                  }`}
              >
                <div className="h-36 w-full rounded-xl bg-emerald-50 overflow-hidden mb-3 flex items-center justify-center text-emerald-700 font-semibold text-xs">
                  {a.photoUrl ? (
                    <img src={a.photoUrl} alt={a.name} className="w-full h-full object-cover" />
                  ) : (
                    `${a.type} PHOTO`
                  )}
                </div>
                <div className="flex justify-between items-center">
                  <div className="font-bold text-sm">{a.name}</div>
                  <StatusBadge status={a.type} />
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  {a.healthRecords?.length || 0} health / injection records • Click to manage
                </div>
                <div className="mt-3 pt-2 border-t border-gray-100 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingAnimalId(a._id);
                      setNewAnimal({ name: a.name, type: a.type, tagNumber: a.tagNumber || "" });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 text-[11px] font-semibold text-gray-700 hover:bg-gray-50"
                  >
                    <Pencil className="h-3 w-3" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteAnimal(a._id);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3 w-3" /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Selected Animal Injection / Health Drawer */}
          {selectedAnimal && (
            <div className="rounded-2xl bg-white border border-gray-200 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold">
                  <Syringe className="inline h-5 w-5 text-[#145d35] mr-2" />
                  {selectedAnimal.name} ({selectedAnimal.type}) — Injection &amp; Health Log
                </h2>
              </div>

              <form onSubmit={handleAddHealth} className="grid sm:grid-cols-5 gap-2.5">
                <input
                  type="date"
                  required
                  value={healthForm.date}
                  onChange={(e) => setHealthForm({ ...healthForm, date: e.target.value })}
                  className="rounded-xl border border-gray-300 px-3 py-2 text-xs"
                />
                <select
                  value={healthForm.recordType}
                  onChange={(e) => setHealthForm({ ...healthForm, recordType: e.target.value })}
                  className="rounded-xl border border-gray-300 px-3 py-2 text-xs"
                >
                  <option value="INJECTION">INJECTION</option>
                  <option value="VACCINATION">VACCINATION</option>
                  <option value="CHECKUP">CHECKUP</option>
                  <option value="TREATMENT">TREATMENT</option>
                </select>
                <input
                  required
                  placeholder="Medicine / Injection Title *"
                  value={healthForm.title}
                  onChange={(e) => setHealthForm({ ...healthForm, title: e.target.value })}
                  className="rounded-xl border border-gray-300 px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Cost (₹)"
                  value={healthForm.cost}
                  onChange={(e) => setHealthForm({ ...healthForm, cost: e.target.value })}
                  className="rounded-xl border border-gray-300 px-3 py-2 text-xs"
                />
                <button type="submit" className="rounded-xl bg-[#145d35] text-white text-xs font-semibold py-2">
                  Add Record
                </button>
              </form>

              <div className="space-y-2">
                {(selectedAnimal.healthRecords || []).map((hr, idx) => (
                  <div key={hr._id || idx} className="flex justify-between rounded-xl bg-gray-50 px-3.5 py-2.5 text-xs">
                    <div>
                      <span className="font-semibold">{hr.title}</span>{" "}
                      <span className="text-gray-500">({hr.recordType} • {hr.date})</span>
                    </div>
                    <span className="font-bold text-orange-600 tabular-nums">₹{hr.cost || 0}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: REVENUE, ANIMAL FEED/HEALTH EXPENSES & REQUESTS */}
      {tab === "revenue" && (
        <div className="space-y-6">
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            Income, Feed &amp; Health Expenses vs Monthly Bill
          </h1>

          <div className="grid lg:grid-cols-2 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (savingExpense) return;
                setError("");
                setNotice("");
                const errMsg = validateExpense(expForm);
                if (errMsg) return setError(errMsg);
                setSavingExpense(true);
                try {
                  if (editingExpenseId) {
                    await api.patch(`/expenses/${editingExpenseId}`, {
                      category: expForm.category,
                      amount: Number(expForm.amount),
                      notes: expForm.notes,
                    });
                    setNotice("Expense entry updated successfully!");
                  } else {
                    await api.post("/expenses", {
                      direction: "OUTGOING",
                      category: expForm.category,
                      amount: Number(expForm.amount),
                      notes: expForm.notes,
                    });
                    setNotice("Expense entry logged successfully!");
                  }
                  setEditingExpenseId(null);
                  setExpForm({ category: "ANIMAL_FEED", amount: "", notes: "" });
                  loadTab("revenue");
                } catch (err) {
                  setError(err.message);
                } finally {
                  setSavingExpense(false);
                }
              }}
              className="rounded-2xl bg-white border border-gray-200 p-5 space-y-3"
            >
              <h2 className="font-semibold text-sm">
                {editingExpenseId ? "Update Animal Feed / Health Expense" : "Log Animal Feed / Health Expense"}
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Category *</label>
                  <select
                    value={expForm.category}
                    onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
                  >
                    <option value="ANIMAL_FEED">Animal Food / Feed</option>
                    <option value="ANIMAL_HEALTH">Animal Health / Vet</option>
                    <option value="OTHER">General Expense</option>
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
              <button
                type="submit"
                disabled={savingExpense}
                className="w-full rounded-xl bg-[#145d35] py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {savingExpense ? "Saving..." : editingExpenseId ? "Update Expense" : "Add Expense"}
              </button>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (sendingReq) return;
                setError("");
                setNotice("");
                const errMsg = validateFarmerRequest(reqForm);
                if (errMsg) return setError(errMsg);
                setSendingReq(true);
                try {
                  const typeLabel = reqForm.requestType.replace(/_/g, " ").toLowerCase();
                  await api.post("/requests", { ...reqForm, amount: Number(reqForm.amount || 0) });
                  setReqForm({ requestType: "ADVANCE_MONEY", amount: "", description: "" });
                  setNotice(`Your ${typeLabel} request was sent to your Milkman successfully!`);
                  loadTab("revenue");
                } catch (err) {
                  setError(err.message);
                } finally {
                  setSendingReq(false);
                }
              }}
              className="rounded-2xl bg-white border border-gray-200 p-5 space-y-3"
            >
              <h2 className="font-semibold text-sm">Request Money or Feed from Milkman</h2>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Request Type *</label>
                  <select
                    value={reqForm.requestType}
                    onChange={(e) => setReqForm({ ...reqForm, requestType: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
                  >
                    <option value="ADVANCE_MONEY">Advance Money</option>
                    <option value="CATTLE_FEED">Cattle Feed</option>
                    <option value="MEDICAL_HELP">Medical Help</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    placeholder="Amount (₹)"
                    value={reqForm.amount}
                    onChange={(e) => setReqForm({ ...reqForm, amount: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">Reason / Description *</label>
                <input
                  required
                  placeholder="Reason / Description"
                  value={reqForm.description}
                  onChange={(e) => setReqForm({ ...reqForm, description: e.target.value })}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={sendingReq}
                className="w-full rounded-xl border border-[#145d35] text-[#145d35] py-2 text-xs font-semibold hover:bg-emerald-50 disabled:opacity-50"
              >
                {sendingReq ? "Sending Request..." : "Send Request"}
              </button>
            </form>
          </div>

          <div className="rounded-2xl bg-white border border-gray-200 p-5">
            <h3 className="font-semibold text-sm mb-3">Recent Income &amp; Expense Ledger</h3>
            <div className="space-y-2">
              {expenses.map((ex) => (
                <div key={ex._id} className="flex items-center justify-between text-xs border-b border-gray-100 pb-2">
                  <span>
                    {ex.date} • {ex.category.replace(/_/g, " ")} ({ex.notes})
                  </span>
                  <div className="flex items-center gap-3">
                    <span className={`font-bold tabular-nums ${ex.direction === "INCOMING" ? "text-[#145d35]" : "text-orange-600"}`}>
                      {ex.direction === "INCOMING" ? "+" : "-"}₹{ex.amount}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingExpenseId(ex._id);
                        setExpForm({ category: ex.category, amount: ex.amount, notes: ex.notes || "" });
                      }}
                      className="text-gray-600 hover:text-[#145d35]"
                      title="Edit entry"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.delete(`/expenses/${ex._id}`);
                          setNotice("Expense entry deleted successfully!");
                          loadTab("revenue");
                        } catch (err) {
                          setError(err.message);
                        }
                      }}
                      className="text-red-500 hover:text-red-700"
                      title="Delete entry"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: PROFILE SETTINGS */}
      {tab === "profile" && (
        <div className="space-y-6 max-w-2xl">
          <h1 className="font-display text-2xl sm:text-3xl font-bold">Farmer Profile Settings</h1>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.patch("/farmers/profile/me", {
                farmerName: profForm.farmerName,
                expectedBillCycle: profForm.expectedBillCycle,
                bankDetails: {
                  accountHolderName: profForm.farmerName,
                  bankName: profForm.bankName,
                  accountNumber: profForm.accountNumber,
                  ifscCode: profForm.ifscCode,
                  upiId: profForm.upiId,
                },
              });
              setNotice("Farmer profile updated");
              refreshSession();
            }}
            className="rounded-2xl bg-white border border-gray-200 p-6 space-y-4"
          >
            <div>
              <label className="text-xs text-gray-500">Farmer Name</label>
              <input
                value={profForm.farmerName}
                onChange={(e) => setProfForm({ ...profForm, farmerName: e.target.value })}
                className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-gray-500">Expected Bill Cycle</label>
              <select
                value={profForm.expectedBillCycle}
                onChange={(e) => setProfForm({ ...profForm, expectedBillCycle: e.target.value })}
                className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              >
                <option value="WEEKLY">Weekly</option>
                <option value="EVERY_10_DAYS">10 Days Once</option>
                <option value="EVERY_15_DAYS">15 Days Once</option>
                <option value="MONTHLY">Monthly</option>
              </select>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                placeholder="Bank Name"
                value={profForm.bankName}
                onChange={(e) => setProfForm({ ...profForm, bankName: e.target.value })}
                className="rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="Account Number"
                value={profForm.accountNumber}
                onChange={(e) => setProfForm({ ...profForm, accountNumber: e.target.value })}
                className="rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="IFSC Code"
                value={profForm.ifscCode}
                onChange={(e) => setProfForm({ ...profForm, ifscCode: e.target.value })}
                className="rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="UPI ID"
                value={profForm.upiId}
                onChange={(e) => setProfForm({ ...profForm, upiId: e.target.value })}
                className="rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <button type="submit" className="rounded-xl bg-[#145d35] px-6 py-2.5 text-xs font-semibold text-white">
              Save Profile
            </button>
          </form>
        </div>
      )}

      {/* TAB: HELP & SUPPORT */}
      {tab === "support" && (
        <div className="space-y-6 max-w-2xl">
          <h1 className="font-display text-2xl sm:text-3xl font-bold">Help &amp; Support</h1>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.post("/support", ticketForm);
              setTicketForm({ subject: "", message: "" });
              setNotice("Support ticket submitted");
              loadTab("support");
            }}
            className="rounded-2xl bg-white border border-gray-200 p-5 space-y-3"
          >
            <input
              required
              placeholder="Subject"
              value={ticketForm.subject}
              onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })}
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
            />
            <textarea
              required
              rows={3}
              placeholder="Describe your question..."
              value={ticketForm.message}
              onChange={(e) => setTicketForm({ ...ticketForm, message: e.target.value })}
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
            />
            <button type="submit" className="rounded-xl bg-[#145d35] px-5 py-2 text-xs font-semibold text-white">
              Submit Ticket
            </button>
          </form>
        </div>
      )}
    </SidebarShell>
  );
}
