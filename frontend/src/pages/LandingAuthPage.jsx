import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, Camera, ShieldCheck, Smartphone, UserCheck, ArrowRight, Sparkles } from "lucide-react";
import api, { dedupedGet } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { compressImageFile } from "../utils/imageCompress";
import { STATE_OPTIONS, getDistrictsForState } from "../constants/locations";
import {
  validateCredentialsLogin,
  validateFarmerOtpLogin,
  validateFarmerRegister,
  validateMilkmanRegister,
  validateMobileNumber,
} from "../validations/authValidation";
import dairyBg from "../images/dairy-cows.jpg";

export default function LandingAuthPage() {
  const { user, logout, loginWithResponse } = useAuth();
  const navigate = useNavigate();

  const [authTab, setAuthTab] = useState("SIGNIN"); // SIGNIN | FARMER_REG | MILKMAN_REG
  const [loginRole, setLoginRole] = useState("FARMER"); // FARMER | CREDENTIALS
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [milkmenList, setMilkmenList] = useState([]);

  // Farmer Sign In state
  const [farmerMobile, setFarmerMobile] = useState("");
  const [farmerOtp, setFarmerOtp] = useState("");
  const [farmerOtpSent, setFarmerOtpSent] = useState(false);

  // Milkman / Admin Sign In state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  // Farmer Self-Registration state
  const [fReg, setFReg] = useState({
    milkmanId: "",
    farmerName: "",
    phone: "",
    email: "",
    village: "",
    state: "",
    district: "",
    pincode: "",
    cows: 0,
    buffaloes: 0,
    goats: 0,
    expectedBillCycle: "MONTHLY",
    accountHolderName: "",
    accountNumber: "",
    ifscCode: "",
    bankName: "",
  });
  const [fPhoto, setFPhoto] = useState(null);
  const [fMobileOtp, setFMobileOtp] = useState("");
  const [fMobileOtpSent, setFMobileOtpSent] = useState(false);
  const [fVerificationToken, setFVerificationToken] = useState("");

  // Milkman Registration state
  const [mReg, setMReg] = useState({
    name: "",
    businessName: "",
    phone: "",
    email: "",
    street: "",
    village: "",
    state: "",
    district: "",
    pincode: "",
    accountHolderName: "",
    accountNumber: "",
    ifscCode: "",
    bankName: "",
    upiId: "",
  });
  const [mPhoto, setMPhoto] = useState(null);
  const [mMobileOtp, setMMobileOtp] = useState("");
  const [mMobileOtpSent, setMMobileOtpSent] = useState(false);
  const [mVerificationToken, setMVerificationToken] = useState("");

  useEffect(() => {
    dedupedGet("/auth/milkmen-list")
      .then((res) => setMilkmenList(res.data.data || []))
      .catch(() => { });
  }, []);

  const navigateByRole = (role) => {
    if (role === "ADMIN") navigate("/admin/approvals");
    else if (role === "MILKMAN") navigate("/milkman/dashboard");
    else if (role === "FARMER") navigate("/farmer/records");
  };

  // Farmer Sign In Handlers
  const handleSendFarmerLoginOtp = async () => {
    setError("");
    setInfo("");
    const mobileErr = validateMobileNumber(farmerMobile);
    if (mobileErr) return setError(mobileErr);

    setLoading(true);
    try {
      const res = await api.post("/auth/otp/send", {
        mobileNumber: farmerMobile,
        purpose: "FARMER_LOGIN",
      });
      setFarmerOtpSent(true);
      setInfo(`SMS OTP sent to ${res.data.data.mobileNumber}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFarmerLogin = async (e) => {
    e.preventDefault();
    setError("");
    const errMsg = validateFarmerOtpLogin({ mobileNumber: farmerMobile, otp: farmerOtp });
    if (errMsg) return setError(errMsg);

    setLoading(true);
    try {
      const res = await api.post("/auth/farmer/login", {
        mobileNumber: farmerMobile,
        otp: farmerOtp,
      });
      loginWithResponse(res.data.data);
      navigateByRole(res.data.data.user.role);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Milkman / Admin Sign In Handler
  const handleCredentialsLogin = async (e) => {
    e.preventDefault();
    setError("");
    const errMsg = validateCredentialsLogin({ username, password });
    if (errMsg) return setError(errMsg);

    setLoading(true);
    try {
      const res = await api.post("/auth/login", { username, password });
      loginWithResponse(res.data.data);
      navigateByRole(res.data.data.user.role);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Shared Registration OTP Send/Verify
  const handleSendRegOtp = async (phone, purpose) => {
    setError("");
    setInfo("");
    const mobileErr = validateMobileNumber(phone);
    if (mobileErr) return setError(mobileErr);

    setLoading(true);
    try {
      const res = await api.post("/auth/otp/send", { mobileNumber: phone, purpose });
      if (purpose === "FARMER_REGISTER") setFMobileOtpSent(true);
      else setMMobileOtpSent(true);
      setInfo(`SMS OTP sent to ${res.data.data.mobileNumber}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyRegOtp = async (phone, otp, purpose) => {
    setError("");
    setInfo("");
    if (!otp || otp.trim().length < 4) return setError("Enter the SMS OTP received on your phone");

    setLoading(true);
    try {
      const res = await api.post("/auth/otp/verify", { mobileNumber: phone, otp, purpose });
      if (purpose === "FARMER_REGISTER") setFVerificationToken(res.data.data.mobileVerificationToken);
      else setMVerificationToken(res.data.data.mobileVerificationToken);
      setInfo("Mobile number verified via SMS OTP");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Farmer Registration Submit
  const handleFarmerRegister = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    const errMsg = validateFarmerRegister(fReg, fVerificationToken);
    if (errMsg) return setError(errMsg);

    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("mobileVerificationToken", fVerificationToken);
      fd.append("milkmanId", fReg.milkmanId);
      fd.append("farmerName", fReg.farmerName);
      if (fReg.email) fd.append("email", fReg.email);
      fd.append(
        "address",
        JSON.stringify({
          village: fReg.village,
          district: fReg.district,
          state: fReg.state,
          pincode: fReg.pincode,
        })
      );
      fd.append(
        "animalCounts",
        JSON.stringify({
          cows: Number(fReg.cows),
          buffaloes: Number(fReg.buffaloes),
          goats: Number(fReg.goats),
        })
      );
      fd.append("expectedBillCycle", fReg.expectedBillCycle);
      fd.append(
        "bankDetails",
        JSON.stringify({
          accountHolderName: fReg.accountHolderName || fReg.farmerName,
          accountNumber: fReg.accountNumber,
          ifscCode: fReg.ifscCode,
          bankName: fReg.bankName,
        })
      );
      if (fPhoto) {
        const compressed = await compressImageFile(fPhoto, { maxWidth: 600 });
        fd.append("profilePhoto", compressed);
      }

      const res = await api.post("/auth/farmer/register", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setInfo(res.data.message);
      setAuthTab("SIGNIN");
      setLoginRole("FARMER");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Milkman Registration Submit
  const handleMilkmanRegister = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    const errMsg = validateMilkmanRegister(mReg, mVerificationToken);
    if (errMsg) return setError(errMsg);

    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("mobileVerificationToken", mVerificationToken);
      fd.append("name", mReg.name);
      fd.append("businessName", mReg.businessName);
      fd.append("email", mReg.email);
      fd.append(
        "address",
        JSON.stringify({
          street: mReg.street,
          village: mReg.village,
          district: mReg.district,
          state: mReg.state,
          pincode: mReg.pincode,
        })
      );
      fd.append(
        "bankDetails",
        JSON.stringify({
          accountHolderName: mReg.accountHolderName,
          accountNumber: mReg.accountNumber,
          ifscCode: mReg.ifscCode,
          bankName: mReg.bankName,
          upiId: mReg.upiId,
        })
      );
      if (mPhoto) {
        const compressed = await compressImageFile(mPhoto, { maxWidth: 600 });
        fd.append("profilePhoto", compressed);
      }

      const res = await api.post("/auth/milkman/register", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setInfo(res.data.message);
      setAuthTab("SIGNIN");
      setLoginRole("CREDENTIALS");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const farmerDistricts = getDistrictsForState(fReg.state);
  const milkmanDistricts = getDistrictsForState(mReg.state);

  return (
    <div className="min-h-screen bg-[#f6f8f7]">
      {/* Top Navbar */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#145d35] text-white font-bold flex items-center justify-center">
              P
            </div>
            <div>
              <span className="font-bold text-base text-[#111c16]">PaalNote</span>
              <span className="ml-2 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-[#145d35]">
                BY MILKSYNC
              </span>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-6 text-xs font-medium text-gray-600">
            <a href="#portal" className="hover:text-[#145d35]">Access Portal</a>
            <a href="#reconciliation-demo" className="hover:text-[#145d35]">OCR Reconciliation</a>
            <a href="#features" className="hover:text-[#145d35]">Why PaalNote</a>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <button
                  onClick={() => navigateByRole(user.role)}
                  className="rounded-xl bg-[#145d35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0d4225]"
                >
                  Open {user.role} Dashboard
                </button>
                <button
                  onClick={logout}
                  className="rounded-xl border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => {
                    setAuthTab("FARMER_REG");
                    document.getElementById("portal")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="rounded-xl border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Farmer Register
                </button>
                <button
                  onClick={() => {
                    setAuthTab("MILKMAN_REG");
                    document.getElementById("portal")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="rounded-xl border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Milkman Register
                </button>
                <button
                  onClick={() => {
                    setAuthTab("SIGNIN");
                    document.getElementById("portal")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="rounded-xl bg-[#145d35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0d4225]"
                >
                  Sign In
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section
        className="relative bg-cover bg-center bg-no-repeat text-white py-16 px-4"
        style={{
          backgroundImage: `
      linear-gradient(rgba(8, 55, 30, 0.65), rgba(8, 65, 35, 0.75)),
      url(${dairyBg})
    `,
        }}
      >
        <div className="max-w-4xl mx-auto text-center relative z-10">

          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/20 px-3.5 py-1 text-[11px] font-semibold tracking-wider uppercase">
            <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
            Automating Village Dairy Societies Daily
          </span>

          <h1 className="mt-5 font-display text-3xl sm:text-5xl font-bold leading-tight">
            Fair Milk Pricing &amp;
            <span className="italic text-emerald-200"> 1-Tap Photo</span>
            Reconciliation
          </h1>

          <p className="mt-4 text-sm sm:text-base text-emerald-100 max-w-2xl mx-auto">
            Empowering rural dairy farmers and milkmen with instant notebook OCR scanning, transparent daily
            morning/evening ledgers, cattle health tracking, and automated bill settlements.
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-3 text-xs">
            <span className="rounded-full bg-black/25 border border-white/15 px-3.5 py-1.5">
              ✓ Twilio SMS OTP Verified
            </span>
            <span className="rounded-full bg-black/25 border border-white/15 px-3.5 py-1.5">
              ✓ Zero Deduction Disputes
            </span>
            <span className="rounded-full bg-black/25 border border-white/15 px-3.5 py-1.5">
              ✓ 2-Day Bill Reminders
            </span>
          </div>

        </div>
      </section>

      {/* Split Auth Portal */}
      <section id="portal" className="max-w-5xl mx-auto px-4 mt-5 relative z-10">
        <div className="rounded-2xl bg-white shadow-xl border border-gray-200 overflow-hidden">
          {/* 3 Portal Tabs: Sign In | Farmer Register | Milkman Register */}
          <div className="grid grid-cols-3 border-b border-gray-200 bg-gray-50">
            <button
              onClick={() => {
                setAuthTab("SIGNIN");
                setError("");
              }}
              className={`py-3.5 text-xs sm:text-sm font-semibold transition ${authTab === "SIGNIN"
                ? "bg-white text-[#145d35] border-b-2 border-[#145d35]"
                : "text-gray-500 hover:text-gray-800"
                }`}
            >
              Sign In
            </button>
            <button
              onClick={() => {
                setAuthTab("FARMER_REG");
                setError("");
              }}
              className={`py-3.5 text-xs sm:text-sm font-semibold transition ${authTab === "FARMER_REG"
                ? "bg-white text-[#145d35] border-b-2 border-[#145d35]"
                : "text-gray-500 hover:text-gray-800"
                }`}
            >
              Farmer Registration Form
            </button>
            <button
              onClick={() => {
                setAuthTab("MILKMAN_REG");
                setError("");
              }}
              className={`py-3.5 text-xs sm:text-sm font-semibold transition ${authTab === "MILKMAN_REG"
                ? "bg-white text-[#145d35] border-b-2 border-[#145d35]"
                : "text-gray-500 hover:text-gray-800"
                }`}
            >
              Milkman Registration Form
            </button>
          </div>

          <div className="grid md:grid-cols-5">
            {/* Left Forest Green Panel */}
            <div className="md:col-span-2 bg-[#0d4225] text-white p-7 flex flex-col justify-between">
              <div>
                <span className="inline-block rounded-md bg-white/10 px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase text-emerald-200">
                  PAALNOTE VERIFIED
                </span>
                <h2 className="mt-4 font-display text-2xl font-bold leading-snug">
                  Fast collection. Zero disputes.
                </h2>
                <p className="mt-2 text-xs text-emerald-100/90 leading-relaxed">
                  Role-verified access for Farmers, Milkmen, and Platform Admins.
                </p>

                <ul className="mt-6 space-y-3 text-xs text-emerald-100">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0 mt-0.5" />
                    <span>Farmers register with Twilio SMS OTP &amp; log in after Milkman approval</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0 mt-0.5" />
                    <span>Milkmen register with SMS OTP &amp; receive Username + Password on Admin approval</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0 mt-0.5" />
                    <span>Notebook OCR reconciliation &amp; 100% stored-data billing</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0 mt-0.5" />
                    <span>Voice mic entry &amp; cattle injection health cards</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-4 border-t border-white/15 flex justify-between text-[11px] text-emerald-200/80">
                <span>NDDB Compliant</span>
                <span>v2.4 LTS</span>
              </div>
            </div>

            {/* Right Interactive Panel */}
            <div className="md:col-span-3 p-6 sm:p-8">
              {error && (
                <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}
              {info && (
                <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
                  {info}
                </div>
              )}

              {/* TAB 1: SIGN IN */}
              {authTab === "SIGNIN" && (
                <div>
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-gray-100 p-1 mb-6">
                    <button
                      type="button"
                      onClick={() => {
                        setLoginRole("FARMER");
                        setError("");
                      }}
                      className={`rounded-lg py-2 text-xs font-semibold transition flex items-center justify-center gap-1.5 ${loginRole === "FARMER" ? "bg-white text-[#145d35] shadow-sm" : "text-gray-600"
                        }`}
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      Farmer (Mobile OTP)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginRole("CREDENTIALS");
                        setError("");
                      }}
                      className={`rounded-lg py-2 text-xs font-semibold transition flex items-center justify-center gap-1.5 ${loginRole === "CREDENTIALS" ? "bg-white text-[#145d35] shadow-sm" : "text-gray-600"
                        }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Milkman / Admin
                    </button>
                  </div>

                  {loginRole === "FARMER" ? (
                    <form onSubmit={handleFarmerLogin} className="space-y-4">
                      <div>
                        <label htmlFor="login-farmer-mobile" className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                          Registered Farmer Mobile Number *
                        </label>
                        <div className="flex gap-2">
                          <input
                            id="login-farmer-mobile"
                            type="tel"
                            required
                            placeholder="e.g. 9876543210"
                            value={farmerMobile}
                            onChange={(e) => setFarmerMobile(e.target.value)}
                            className="flex-1 rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-[#145d35] focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={loading || !farmerMobile}
                            onClick={handleSendFarmerLoginOtp}
                            className="rounded-xl border border-[#145d35] px-4 py-2.5 text-xs font-semibold text-[#145d35] hover:bg-emerald-50 disabled:opacity-50"
                          >
                            {farmerOtpSent ? "Resend OTP" : "Send OTP"}
                          </button>
                        </div>
                        <p className="mt-1 text-[11px] text-gray-500">
                          Only farmers approved by their Milkman can receive SMS OTP and sign in.
                        </p>
                      </div>

                      {farmerOtpSent && (
                        <div>
                          <label htmlFor="login-farmer-otp" className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            SMS Verification OTP *
                          </label>
                          <input
                            id="login-farmer-otp"
                            type="text"
                            required
                            maxLength={8}
                            placeholder="Enter SMS OTP"
                            value={farmerOtp}
                            onChange={(e) => setFarmerOtp(e.target.value)}
                            className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm tracking-widest tabular-nums focus:border-[#145d35] focus:outline-none"
                          />
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={loading || !farmerOtpSent}
                        className="w-full rounded-xl bg-[#145d35] py-3 text-sm font-semibold text-white hover:bg-[#0d4225] disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {loading ? "Verifying..." : "Verify OTP & Open Farmer Dashboard"}
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleCredentialsLogin} className="space-y-4">
                      <div>
                        <label htmlFor="login-username" className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                          Username (Milkman Approved / Admin) *
                        </label>
                        <input
                          id="login-username"
                          type="text"
                          required
                          placeholder="e.g. mm_rajesh_a1b2 or admin"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-[#145d35] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label htmlFor="login-password" className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                          Password *
                        </label>
                        <input
                          id="login-password"
                          type="password"
                          required
                          placeholder="Enter your password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-[#145d35] focus:outline-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded-xl bg-[#145d35] py-3 text-sm font-semibold text-white hover:bg-[#0d4225] disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {loading ? "Signing in..." : "Sign In to Dashboard"}
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* TAB 2: FARMER REGISTRATION FORM */}
              {authTab === "FARMER_REG" && (
                <form onSubmit={handleFarmerRegister} className="space-y-3.5 max-h-[540px] overflow-y-auto pr-1">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="freg-milkman" className="block text-[11px] font-semibold text-gray-700">
                        Select Milkman *
                      </label>
                      <select
                        id="freg-milkman"
                        required
                        value={fReg.milkmanId}
                        onChange={(e) => setFReg({ ...fReg, milkmanId: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
                      >
                        <option value="">-- Choose Approved Milkman --</option>
                        {milkmenList.map((mm) => (
                          <option key={mm._id} value={mm._id}>
                            {mm.name} — {mm.businessName} ({mm.milkmanCode || "Active"})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="freg-name" className="block text-[11px] font-semibold text-gray-700">
                        Farmer Full Name *
                      </label>
                      <input
                        id="freg-name"
                        required
                        value={fReg.farmerName}
                        onChange={(e) => setFReg({ ...fReg, farmerName: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                        placeholder="Kannan K."
                      />
                    </div>
                  </div>

                  {/* Mobile + Twilio SMS OTP */}
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <label htmlFor="freg-phone" className="text-[11px] font-semibold text-gray-700">
                        Mobile Number (Twilio SMS OTP Verification) *
                      </label>
                      {fVerificationToken && (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                          ✓ Mobile Verified
                        </span>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <input
                        id="freg-phone"
                        required
                        disabled={Boolean(fVerificationToken)}
                        value={fReg.phone}
                        onChange={(e) => setFReg({ ...fReg, phone: e.target.value })}
                        className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs"
                        placeholder="10-digit mobile"
                      />
                      {!fVerificationToken && (
                        <button
                          type="button"
                          disabled={loading || !fReg.phone}
                          onClick={() => handleSendRegOtp(fReg.phone, "FARMER_REGISTER")}
                          className="rounded-lg bg-white border border-gray-300 px-3 py-1.5 text-xs font-semibold"
                        >
                          {fMobileOtpSent ? "Resend OTP" : "Send OTP"}
                        </button>
                      )}
                    </div>
                    {fMobileOtpSent && !fVerificationToken && (
                      <div className="flex gap-2">
                        <input
                          id="freg-otp"
                          value={fMobileOtp}
                          onChange={(e) => setFMobileOtp(e.target.value)}
                          className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs"
                          placeholder="Enter SMS OTP"
                        />
                        <button
                          type="button"
                          disabled={loading || !fMobileOtp}
                          onClick={() => handleVerifyRegOtp(fReg.phone, fMobileOtp, "FARMER_REGISTER")}
                          className="rounded-lg bg-[#145d35] text-white px-3 py-1.5 text-xs font-semibold"
                        >
                          Verify OTP
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Address with State & District Select */}
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="freg-state" className="block text-[11px] font-semibold text-gray-700">
                        State *
                      </label>
                      <select
                        id="freg-state"
                        required
                        value={fReg.state}
                        onChange={(e) => setFReg({ ...fReg, state: e.target.value, district: "" })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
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
                      <label htmlFor="freg-district" className="block text-[11px] font-semibold text-gray-700">
                        District *
                      </label>
                      <select
                        id="freg-district"
                        required
                        disabled={!fReg.state}
                        value={fReg.district}
                        onChange={(e) => setFReg({ ...fReg, district: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white disabled:bg-gray-100"
                      >
                        <option value="">-- Select District --</option>
                        {farmerDistricts.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="freg-village" className="block text-[11px] font-semibold text-gray-700">
                        Village / Town *
                      </label>
                      <input
                        id="freg-village"
                        required
                        value={fReg.village}
                        onChange={(e) => setFReg({ ...fReg, village: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                        placeholder="Village name"
                      />
                    </div>
                    <div>
                      <label htmlFor="freg-pincode" className="block text-[11px] font-semibold text-gray-700">
                        Pincode (6 digits) *
                      </label>
                      <input
                        id="freg-pincode"
                        required
                        maxLength={6}
                        value={fReg.pincode}
                        onChange={(e) => setFReg({ ...fReg, pincode: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                        placeholder="600001"
                      />
                    </div>
                  </div>

                  {/* Cattle Counts & Expected Bill Cycle */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label htmlFor="freg-cows" className="block text-[11px] font-semibold text-gray-700">
                        Cows Count
                      </label>
                      <input
                        id="freg-cows"
                        type="number"
                        min="0"
                        value={fReg.cows}
                        onChange={(e) => setFReg({ ...fReg, cows: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="freg-goats" className="block text-[11px] font-semibold text-gray-700">
                        Goats Count
                      </label>
                      <input
                        id="freg-goats"
                        type="number"
                        min="0"
                        value={fReg.goats}
                        onChange={(e) => setFReg({ ...fReg, goats: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="col-span-2">
                      <label htmlFor="freg-cycle" className="block text-[11px] font-semibold text-gray-700">
                        Expected Bill Cycle *
                      </label>
                      <select
                        id="freg-cycle"
                        value={fReg.expectedBillCycle}
                        onChange={(e) => setFReg({ ...fReg, expectedBillCycle: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-2.5 py-1.5 text-xs bg-white"
                      >
                        <option value="WEEKLY">Weekly Bill</option>
                        <option value="EVERY_10_DAYS">10 Days Once</option>
                        <option value="EVERY_15_DAYS">15 Days Once</option>
                        <option value="MONTHLY">Monthly Bill</option>
                      </select>
                    </div>
                  </div>

                  {/* Optional Bank Details */}
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="freg-bank-name" className="block text-[11px] font-semibold text-gray-700">
                        Bank Name
                      </label>
                      <input
                        id="freg-bank-name"
                        value={fReg.bankName}
                        onChange={(e) => setFReg({ ...fReg, bankName: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-1.5 text-xs"
                        placeholder="State Bank of India"
                      />
                    </div>
                    <div>
                      <label htmlFor="freg-bank-acc" className="block text-[11px] font-semibold text-gray-700">
                        Bank Account Number
                      </label>
                      <input
                        id="freg-bank-acc"
                        value={fReg.accountNumber}
                        onChange={(e) => setFReg({ ...fReg, accountNumber: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-1.5 text-xs"
                        placeholder="9-18 digits"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="freg-photo" className="block text-[11px] font-semibold text-gray-700 mb-1">
                      Farmer Profile Photo (Optional)
                    </label>
                    <label
                      htmlFor="freg-photo"
                      className="flex items-center gap-2 rounded-xl border border-dashed border-gray-300 px-3 py-2 text-xs text-gray-600 cursor-pointer hover:bg-gray-50"
                    >
                      <Camera className="h-4 w-4 text-[#145d35]" />
                      <span>{fPhoto ? fPhoto.name : "Upload Profile Photo (auto-compressed)"}</span>
                      <input
                        id="freg-photo"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => setFPhoto(e.target.files?.[0] || null)}
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !fVerificationToken}
                    className="w-full rounded-xl bg-[#145d35] py-2.5 text-xs font-semibold text-white hover:bg-[#0d4225] disabled:opacity-50"
                  >
                    {loading ? "Submitting..." : "Submit Farmer Registration for Milkman Approval"}
                  </button>
                </form>
              )}

              {/* TAB 3: MILKMAN REGISTRATION FORM */}
              {authTab === "MILKMAN_REG" && (
                <form onSubmit={handleMilkmanRegister} className="space-y-3.5 max-h-[540px] overflow-y-auto pr-1">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="mreg-name" className="block text-[11px] font-semibold text-gray-700">
                        Full Name *
                      </label>
                      <input
                        id="mreg-name"
                        required
                        value={mReg.name}
                        onChange={(e) => setMReg({ ...mReg, name: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                        placeholder="Rajesh Patil"
                      />
                    </div>
                    <div>
                      <label htmlFor="mreg-biz" className="block text-[11px] font-semibold text-gray-700">
                        Business / Dairy Name *
                      </label>
                      <input
                        id="mreg-biz"
                        required
                        value={mReg.businessName}
                        onChange={(e) => setMReg({ ...mReg, businessName: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                        placeholder="Patil Dairy & Chilling Center"
                      />
                    </div>
                  </div>

                  {/* Mobile + Twilio SMS OTP */}
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <label htmlFor="mreg-phone" className="text-[11px] font-semibold text-gray-700">
                        Mobile Number (Twilio SMS OTP Verification) *
                      </label>
                      {mVerificationToken && (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                          ✓ Mobile Verified
                        </span>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <input
                        id="mreg-phone"
                        required
                        disabled={Boolean(mVerificationToken)}
                        value={mReg.phone}
                        onChange={(e) => setMReg({ ...mReg, phone: e.target.value })}
                        className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs"
                        placeholder="10-digit mobile"
                      />
                      {!mVerificationToken && (
                        <button
                          type="button"
                          disabled={loading || !mReg.phone}
                          onClick={() => handleSendRegOtp(mReg.phone, "MILKMAN_REGISTER")}
                          className="rounded-lg bg-white border border-gray-300 px-3 py-1.5 text-xs font-semibold"
                        >
                          {mMobileOtpSent ? "Resend OTP" : "Send OTP"}
                        </button>
                      )}
                    </div>
                    {mMobileOtpSent && !mVerificationToken && (
                      <div className="flex gap-2">
                        <input
                          id="mreg-otp"
                          value={mMobileOtp}
                          onChange={(e) => setMMobileOtp(e.target.value)}
                          className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs"
                          placeholder="Enter SMS OTP"
                        />
                        <button
                          type="button"
                          disabled={loading || !mMobileOtp}
                          onClick={() => handleVerifyRegOtp(mReg.phone, mMobileOtp, "MILKMAN_REGISTER")}
                          className="rounded-lg bg-[#145d35] text-white px-3 py-1.5 text-xs font-semibold"
                        >
                          Verify OTP
                        </button>
                      </div>
                    )}
                  </div>

                  <div>
                    <label htmlFor="mreg-email" className="block text-[11px] font-semibold text-gray-700">
                      Email Address *
                    </label>
                    <input
                      id="mreg-email"
                      type="email"
                      required
                      value={mReg.email}
                      onChange={(e) => setMReg({ ...mReg, email: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                      placeholder="milkman@example.com"
                    />
                  </div>

                  {/* Address with State & District Select */}
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="mreg-state" className="block text-[11px] font-semibold text-gray-700">
                        State *
                      </label>
                      <select
                        id="mreg-state"
                        required
                        value={mReg.state}
                        onChange={(e) => setMReg({ ...mReg, state: e.target.value, district: "" })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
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
                      <label htmlFor="mreg-district" className="block text-[11px] font-semibold text-gray-700">
                        District *
                      </label>
                      <select
                        id="mreg-district"
                        required
                        disabled={!mReg.state}
                        value={mReg.district}
                        onChange={(e) => setMReg({ ...mReg, district: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white disabled:bg-gray-100"
                      >
                        <option value="">-- Select District --</option>
                        {milkmanDistricts.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="mreg-village" className="block text-[11px] font-semibold text-gray-700">
                        Village / Town *
                      </label>
                      <input
                        id="mreg-village"
                        required
                        value={mReg.village}
                        onChange={(e) => setMReg({ ...mReg, village: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                        placeholder="Village name"
                      />
                    </div>
                    <div>
                      <label htmlFor="mreg-pincode" className="block text-[11px] font-semibold text-gray-700">
                        Pincode (6 digits) *
                      </label>
                      <input
                        id="mreg-pincode"
                        required
                        maxLength={6}
                        value={mReg.pincode}
                        onChange={(e) => setMReg({ ...mReg, pincode: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                        placeholder="416306"
                      />
                    </div>
                  </div>

                  {/* Bank Details */}
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="mreg-holder" className="block text-[11px] font-semibold text-gray-700">
                        Account Holder Name *
                      </label>
                      <input
                        id="mreg-holder"
                        required
                        value={mReg.accountHolderName}
                        onChange={(e) => setMReg({ ...mReg, accountHolderName: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-1.5 text-xs"
                        placeholder="Account Holder Name"
                      />
                    </div>
                    <div>
                      <label htmlFor="mreg-acc" className="block text-[11px] font-semibold text-gray-700">
                        Bank Account Number *
                      </label>
                      <input
                        id="mreg-acc"
                        required
                        value={mReg.accountNumber}
                        onChange={(e) => setMReg({ ...mReg, accountNumber: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-1.5 text-xs"
                        placeholder="9-18 digits"
                      />
                    </div>
                    <div>
                      <label htmlFor="mreg-ifsc" className="block text-[11px] font-semibold text-gray-700">
                        IFSC Code
                      </label>
                      <input
                        id="mreg-ifsc"
                        value={mReg.ifscCode}
                        onChange={(e) => setMReg({ ...mReg, ifscCode: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-1.5 text-xs"
                        placeholder="MAHB0000412"
                      />
                    </div>
                    <div>
                      <label htmlFor="mreg-bank" className="block text-[11px] font-semibold text-gray-700">
                        Bank Name / UPI ID
                      </label>
                      <input
                        id="mreg-bank"
                        value={mReg.bankName}
                        onChange={(e) => setMReg({ ...mReg, bankName: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-1.5 text-xs"
                        placeholder="Bank of Maharashtra"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="mreg-photo" className="block text-[11px] font-semibold text-gray-700 mb-1">
                      Profile Photo (Optional)
                    </label>
                    <label
                      htmlFor="mreg-photo"
                      className="flex items-center gap-2 rounded-xl border border-dashed border-gray-300 px-3 py-2 text-xs text-gray-600 cursor-pointer hover:bg-gray-50"
                    >
                      <Camera className="h-4 w-4 text-[#145d35]" />
                      <span>{mPhoto ? mPhoto.name : "Upload Profile Photo (auto-compressed)"}</span>
                      <input
                        id="mreg-photo"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => setMPhoto(e.target.files?.[0] || null)}
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !mVerificationToken}
                    className="w-full rounded-xl bg-[#145d35] py-2.5 text-xs font-semibold text-white hover:bg-[#0d4225] disabled:opacity-50"
                  >
                    {loading ? "Submitting..." : "Submit Milkman Registration for Admin Approval"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Why Trust Sections */}
      <section id="reconciliation-demo" className="max-w-6xl mx-auto px-4 py-16">
        <div className="text-center mb-10">
          <span className="text-[11px] font-bold tracking-wider uppercase text-[#145d35]">
            Live Verification Architecture
          </span>
          <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold">
            Transparent Ledgers &amp; Instant OCR Reconciliation
          </h2>
        </div>

        <div id="features" className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              title: "Physical Passbook OCR",
              desc: "Snap a photo of handwritten milk notebooks to extract morning & evening tables in seconds.",
            },
            {
              title: "Zero-Dispute Variance Audit",
              desc: "Hash-map comparison matches OCR rows against Milkman records with 0-100% confidence.",
            },
            {
              title: "Advance & Bill Settlements",
              desc: "Automatic advance deductions with 2-day-before priority queue reminders.",
            },
            {
              title: "Cattle Health & Expenses",
              desc: "Photo cards for every cow & goat with injection logs compared against monthly milk bills.",
            },
          ].map((card) => (
            <div key={card.title} className="rounded-2xl bg-white border border-gray-200 p-5 shadow-xs">
              <div className="h-8 w-8 rounded-lg bg-emerald-50 text-[#145d35] flex items-center justify-center mb-3">
                <UserCheck className="h-4 w-4" />
              </div>
              <h3 className="font-semibold text-sm text-[#111c16]">{card.title}</h3>
              <p className="mt-1.5 text-xs text-gray-600 leading-relaxed">{card.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Dark Green Footer */}

      {/* Premium PaalNote Footer */}
      <footer className="bg-[#0d4225] text-white">

        {/* Main Footer */}
        <div className="max-w-7xl mx-auto px-6 py-14">

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">

            {/* Brand */}
            <div>
              <div className="flex items-center gap-3 mb-5">
                <div className="h-11 w-11 rounded-xl bg-white flex items-center justify-center">
                  <span className="text-[#145d35] text-2xl font-bold">P</span>
                </div>
                <div>
                  <h2 className="text-xl font-bold">PaalNote</h2>
                  <p className="text-[10px] tracking-widest text-emerald-300 font-semibold">
                    DAIRY MANAGEMENT
                  </p>
                </div>
              </div>

              <p className="text-sm text-emerald-100 leading-7">
                Empowering rural dairy farmers and milkmen with smart
                technology, transparent milk records, and automated
                payment management.
              </p>
            </div>

            {/* Quick Links */}
            <div>
              <h3 className="text-base font-bold mb-5 text-white">
                Quick Links
              </h3>

              <ul className="space-y-3 text-sm text-emerald-100">
                <li>
                  <a href="#" className="hover:text-white transition">
                    Home
                  </a>
                </li>
                <li>
                  <a href="#portal" className="hover:text-white transition">
                    Sign In
                  </a>
                </li>
                <li>
                  <a href="#portal" className="hover:text-white transition">
                    Farmer Registration
                  </a>
                </li>
                <li>
                  <a href="#portal" className="hover:text-white transition">
                    Milkman Registration
                  </a>
                </li>
              </ul>
            </div>

            {/* Features */}
            <div>
              <h3 className="text-base font-bold mb-5 text-white">
                Our Features
              </h3>

              <ul className="space-y-3 text-sm text-emerald-100">
                <li>Milk Collection Records</li>
                <li>Photo OCR Scanning</li>
                <li>Daily Milk Ledger</li>
                <li>Cattle Health Tracking</li>
                <li>Automated Bill Settlement</li>
              </ul>
            </div>

            {/* CTA */}
            <div>
              <h3 className="text-base font-bold mb-5 text-white">
                Join PaalNote
              </h3>

              <p className="text-sm text-emerald-100 leading-6 mb-5">
                Bring transparency, accuracy, and simplicity
                to your daily dairy operations.
              </p>

              <a
                href="#portal"
                className="inline-flex items-center justify-center rounded-xl
          bg-emerald-300 px-5 py-3 text-sm font-bold
          text-[#0d4225] hover:bg-emerald-200 transition shadow-lg"
              >
                Register Your Dairy →
              </a>
            </div>

          </div>

          {/* Bottom Footer */}
          <div className="border-t border-emerald-800 mt-12 pt-6
      flex flex-col sm:flex-row items-center justify-between gap-4">

            <p className="text-xs text-emerald-200 text-center">
              © {new Date().getFullYear()} PaalNote. All rights reserved.
            </p>

            <p className="text-xs text-emerald-200 text-center">
              Built for Farmers • Designed for Transparency
            </p>

          </div>

        </div>
      </footer>

    </div>
  );
}
