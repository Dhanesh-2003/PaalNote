
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CheckCircle, Shield, Users, XCircle } from "lucide-react";
import api from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import SidebarShell from "../../components/SidebarShell";
import StatusBadge from "../../components/StatusBadge";

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const { tab } = useParams();
  const navigate = useNavigate();

  const activeTab = tab || "approvals";
  const setActiveTab = (nextTab) => navigate(`/admin/${nextTab}`);

  // ALL selected by default
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [milkmen, setMilkmen] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [credsBanner, setCredsBanner] = useState(null);

  // Fetch milkmen based on selected status
  const fetchMilkmen = async (status = statusFilter) => {
    setLoading(true);
    setError("");

    try {
      const params =
        status === "ALL" ? {} : { status };

      const res = await api.get("/milkmen", { params });

      setMilkmen(res.data.data || []);
    } catch (err) {
      setError(err.message);
      setMilkmen([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMilkmen(statusFilter);
  }, [statusFilter]);

  // Approve Milkman
  const handleApprove = async (id) => {
    setError("");

    try {
      const res = await api.patch(`/milkmen/${id}/approve`);

      setCredsBanner(res.data.data);

      await fetchMilkmen(statusFilter);
    } catch (err) {
      setError(err.message);
    }
  };

  // Reject Milkman
  const handleReject = async (id) => {
    setError("");

    try {
      await api.patch(`/milkmen/${id}/reject`);

      await fetchMilkmen(statusFilter);
    } catch (err) {
      setError(err.message);
    }
  };

  const filters = [
    { label: "All", value: "ALL" },
    { label: "Active", value: "ACTIVE" },
    { label: "Pending", value: "PENDING" },
    { label: "Rejected", value: "REJECTED" },
  ];

  return (
    <SidebarShell
      brandSubtitle="ADMIN CONTROL CENTER"
      operatorName={user?.displayName || "Platform Admin"}
      operatorSub={`@${user?.username}`}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onLogout={logout}
      headerBreadcrumbs="Platform Admin > Milkman Approvals"
      headerBadge={
        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-[#145d35]">
          Admin Seeded (.env)
        </span>
      }
      navItems={[
        { id: "approvals", label: "Milkman Approvals", icon: Shield },
        { id: "directory", label: "All Milkmen", icon: Users },
      ]}
    >
      <div className="space-y-6">

        {/* Page Heading + Status Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold">
              Milkman Onboarding &amp; Approvals
            </h1>

            <p className="text-xs sm:text-sm text-gray-600 mt-1">
              Approve verified Milkmen to auto-generate their login username and password via email.
            </p>
          </div>

          {/* Status Filter Buttons */}
          <div className="flex flex-wrap gap-2">
            {filters.map((item) => (
              <button
                key={item.value}
                onClick={() => setStatusFilter(item.value)}
                className={`rounded-xl px-4 py-2 text-xs font-semibold border transition-all ${statusFilter === item.value
                    ? "bg-[#145d35] text-white border-[#145d35] shadow-sm"
                    : "bg-white text-gray-700 border-gray-200 hover:bg-emerald-50 hover:border-emerald-200"
                  }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {error}
          </div>
        )}

        {/* Approval Credentials Banner */}
        {credsBanner && (
          <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-900">
            <div className="font-bold text-sm">
              Milkman Approved &amp; Credentials Generated
            </div>

            <p className="mt-1">
              Username:{" "}
              <code className="font-mono font-bold">
                {credsBanner.username}
              </code>
              {" | "}
              Temp Password:{" "}
              <code className="font-mono font-bold">
                {credsBanner.generatedPassword}
              </code>
              {" | "}
              Code:{" "}
              <code className="font-mono font-bold">
                {credsBanner.milkmanCode}
              </code>
            </p>

            <p className="mt-1 text-[11px] font-semibold">
              SMS Status:{" "}
              {credsBanner.smsDelivered
                ? "✓ Sent to Milkman via Twilio SMS"
                : "⚠ Add TWILIO_PHONE_NUMBER in backend/.env to deliver live SMS (logged to server console)"}
            </p>
          </div>
        )}

        {/* Milkman Table */}
        <div className="rounded-2xl bg-white border border-gray-200 overflow-hidden shadow-xs">

          {loading ? (
            <div className="p-8 text-center text-sm text-gray-500">
              Loading milkmen...
            </div>
          ) : milkmen.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-500">
              No milkmen found for this filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">

                <thead className="bg-gray-50 border-b border-gray-200 text-[11px] uppercase tracking-wider text-gray-500">
                  <tr>
                    <th className="px-4 py-3">
                      Milkman &amp; Business
                    </th>

                    <th className="px-4 py-3">
                      Verified Contact
                    </th>

                    <th className="px-4 py-3">
                      Location
                    </th>

                    <th className="px-4 py-3">
                      Status
                    </th>

                    <th className="px-4 py-3 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {milkmen.map((mm) => (
                    <tr
                      key={mm._id}
                      className="hover:bg-gray-50/60"
                    >
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-[#111c16]">
                          {mm.name}
                        </div>

                        <div className="text-xs text-gray-500">
                          {mm.businessName}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="tabular-nums">
                          {mm.phone}
                        </div>

                        <div className="text-xs text-gray-500">
                          {mm.email}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-xs text-gray-600">
                        {mm.address?.village},{" "}
                        {mm.address?.district} (
                        {mm.address?.pincode})
                      </td>

                      <td className="px-4 py-3.5">
                        <StatusBadge status={mm.status} />
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        {mm.status === "PENDING" ? (
                          <div className="inline-flex gap-2">

                            <button
                              onClick={() => handleApprove(mm._id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#145d35] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0d4225]"
                            >
                              <CheckCircle className="h-3.5 w-3.5" />
                              Approve
                            </button>

                            <button
                              onClick={() => handleReject(mm._id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Reject
                            </button>

                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">
                            {mm.userId?.username
                              ? `@${mm.userId.username}`
                              : "—"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>

              </table>
            </div>
          )}
        </div>
      </div>
    </SidebarShell>
  );
}
