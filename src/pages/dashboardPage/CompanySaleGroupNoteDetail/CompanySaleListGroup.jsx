import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../../../components/authComponent/context/AuthContext";
import { supabase } from "../../../../supabaseClient";
import { MdDeleteForever } from "react-icons/md";
import { MdContentCopy } from "react-icons/md";

const CompanySaleListGroup = () => {
  const { session } = useAuth();
  const location = useLocation();
  const nav = useNavigate();

  // --------------------------------------------------
  // GROUP INFORMATION
  // --------------------------------------------------

  const groupId = location.state?.group_id;
  const groupName = location.state?.group_name || "Company Sale Group";

  const currentUserId = session?.user?.id;

  // Group creator ID
  const creatorId = location.state?.group_creater;

  // Creator can delete everything in this group.
  const isCreator = Boolean(
    currentUserId && creatorId && currentUserId === creatorId,
  );

  // --------------------------------------------------
  // CONSTANTS
  // --------------------------------------------------

  const startYear = 2025;
  const endYear = new Date().getFullYear();

  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  const years = Array.from(
    { length: endYear - startYear + 1 },
    (_, index) => startYear + index,
  );

  const currentMonth = new Date().toLocaleString("default", {
    month: "long",
  });

  // --------------------------------------------------
  // STATES
  // --------------------------------------------------

  const [groupData, setGroupData] = useState({
    groups: [],
    group_member_target: [],
    salesData: [],
  });

  const [loading, setLoading] = useState(true);
  const [loadingDelete, setLoadingDelete] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  // Filters
  const [selectedMonths, setSelectedMonths] = useState([currentMonth]);
  const [selectedYear, setSelectedYear] = useState(endYear);
  const [openMonth, setOpenMonth] = useState(false);

  const [selectedUser, setSelectedUser] = useState("all");
  const [selectedCustomer, setSelectedCustomer] = useState("all");
  const [selectedProduct, setSelectedProduct] = useState("all");
  const [selectedPayMent, setSelectedPayMent] = useState("all");

  // Member details
  const [openMember, setOpenMember] = useState(null);

  // Target modal
  // const [modalType, setModalType] = useState(null);
  // const [incomeAmount, setIncomeAmount] = useState("");
  // const [loadingTarget, setLoadingTarget] = useState(false);

  // --------------------------------------------------
  // HELPER FUNCTIONS
  // --------------------------------------------------

  const formatNumber = (value) => {
    return Number(value || 0).toLocaleString("en-US");
  };

  const getSale = (item) => {
    return item?.group_detail_create_data_list || {};
  };

  // Sales belong to the member selected in SaleForUser_id.
  // Older records fall back to UploadUser_id.
  const getSaleMemberId = (sale) => {
    return sale?.SaleForUser_id || sale?.UploadUser_id;
  };

  // Creator can delete all.
  // Members can delete only sales they uploaded.
  const canDeleteSale = (item) => {
    const sale = getSale(item);

    if (isCreator) return true;

    return (
      sale.UploadUser_id === currentUserId ||
      sale.SaleForUser_id === currentUserId
    );
  };

  // --------------------------------------------------
  // FETCH GROUP DATA
  // --------------------------------------------------

  const fetchGroupData = useCallback(async () => {
    if (!groupId) {
      setLoading(false);
      toast.error("Group ID not found");
      return;
    }

    try {
      setLoading(true);

      // Fetch all selected month groups.
      const { data: groups, error: groupError } = await supabase
        .from("company_sale_group_detail_create")
        .select("*")
        .eq("group_id", groupId)
        .eq("group_year", selectedYear)
        .in("group_month", selectedMonths)
        .order("created_at", { ascending: true });

      if (groupError) throw groupError;

      if (!groups || groups.length === 0) {
        setGroupData({
          groups: [],
          group_member_target: [],
          salesData: [],
        });

        return;
      }

      // All selected month group IDs.
      const groupIds = groups.map((group) => group.id);

      // Fetch sales from all selected months.
      const { data: sales, error: salesError } = await supabase
        .from("company_sale_group_detail_create_data")
        .select("*")
        .in("group_detail_create_id", groupIds)
        .order("id", { ascending: false });

      if (salesError) throw salesError;

      // --------------------------------------------------
      // IMPORTANT: SUM TARGETS ACROSS ALL SELECTED MONTHS
      // --------------------------------------------------

      const targetMap = {};

      groups.forEach((group) => {
        (group.group_member_target || []).forEach((member) => {
          const memberId = member.member_id;

          if (!memberId) return;

          if (!targetMap[memberId]) {
            targetMap[memberId] = {
              ...member,
              member_target: 0,
            };
          }

          targetMap[memberId].member_target += Number(
            member.member_target || 0,
          );
        });
      });

      setGroupData({
        groups,
        group_member_target: Object.values(targetMap),
        salesData: sales || [],
      });
    } catch (error) {
      console.error("Fetch group data error:", error);
      toast.error("Failed to load group data");
    } finally {
      setLoading(false);
    }
  }, [groupId, selectedYear, selectedMonths]);

  // --------------------------------------------------
  // REALTIME + FETCH
  // --------------------------------------------------

  useEffect(() => {
    fetchGroupData();

    if (!groupId) return;

    const channel = supabase
      .channel(`company-sale-${groupId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "company_sale_group_detail_create",
          filter: `group_id=eq.${groupId}`,
        },
        () => fetchGroupData(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "company_sale_group_detail_create_data",
        },
        () => fetchGroupData(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [groupId, fetchGroupData]);

  // --------------------------------------------------
  // MONTH FILTER
  // --------------------------------------------------

  const handleMonthChange = (month) => {
    const isSelected = selectedMonths.includes(month);

    if (isSelected) {
      if (selectedMonths.length === 1) {
        toast.error("At least one month must be selected");
        return;
      }

      setSelectedMonths((previous) =>
        previous.filter((item) => item !== month),
      );

      return;
    }

    if (selectedMonths.length >= 3) {
      toast.error("Maximum 3 months can be selected");
      return;
    }

    setSelectedMonths((previous) => [...previous, month]);
  };

  // --------------------------------------------------
  // MEMBER SALES CALCULATION
  // --------------------------------------------------

  const memberSales = useMemo(() => {
    const result = {};

    groupData.salesData.forEach((item) => {
      const sale = getSale(item);
      const memberId = getSaleMemberId(sale);

      if (!memberId) return;

      const netTotal = Number(sale.NetTotal ?? sale.total ?? 0);

      result[memberId] = (result[memberId] || 0) + netTotal;
    });

    return result;
  }, [groupData.salesData]);

  // --------------------------------------------------
  // MEMBER PROGRESS
  // --------------------------------------------------

  const memberProgress = useMemo(() => {
    return groupData.group_member_target.map((member) => {
      const target = Number(member.member_target || 0);
      const sales = memberSales[member.member_id] || 0;

      const remaining = Math.max(target - sales, 0);

      const percent = target > 0 ? (sales / target) * 100 : 0;

      return {
        ...member,
        target,
        sales,
        remaining,
        percent,
      };
    });
  }, [groupData.group_member_target, memberSales]);

  // --------------------------------------------------
  // FILTER OPTIONS
  // --------------------------------------------------

  const customerOptions = useMemo(() => {
    return [
      ...new Set(
        groupData.salesData
          .map((item) => getSale(item).customer_name)
          .filter(Boolean),
      ),
    ];
  }, [groupData.salesData]);

  const productOptions = useMemo(() => {
    return [
      ...new Set(
        groupData.salesData
          .map((item) => getSale(item).productName)
          .filter(Boolean),
      ),
    ];
  }, [groupData.salesData]);

  // --------------------------------------------------
  // FILTER SALES
  // --------------------------------------------------

  const filteredSales = useMemo(() => {
    return groupData.salesData.filter((item) => {
      const sale = getSale(item);

      const memberId = getSaleMemberId(sale);

      const userMatch = selectedUser === "all" || memberId === selectedUser;

      const customerMatch =
        selectedCustomer === "all" || sale.customer_name === selectedCustomer;

      const productMatch =
        selectedProduct === "all" || sale.productName === selectedProduct;

      const paymentMatch =
        selectedPayMent === "all" || sale.paymentMethod === selectedPayMent;

      return userMatch && customerMatch && productMatch && paymentMatch;
    });
  }, [
    groupData.salesData,
    selectedUser,
    selectedCustomer,
    selectedProduct,
    selectedPayMent,
  ]);

  // --------------------------------------------------
  // TOTAL CALCULATIONS
  // --------------------------------------------------

  const totalTarget = useMemo(() => {
    return groupData.group_member_target.reduce(
      (sum, member) => sum + Number(member.member_target || 0),
      0,
    );
  }, [groupData.group_member_target]);

  const totalSales = useMemo(() => {
    return groupData.salesData.reduce((sum, item) => {
      const sale = getSale(item);

      return sum + Number(sale.NetTotal ?? sale.total ?? 0);
    }, 0);
  }, [groupData.salesData]);

  const remainingTarget = totalTarget - totalSales;

  const totalPercentage =
    totalTarget > 0 ? ((totalSales / totalTarget) * 100).toFixed(1) : "0.0";

  const totalFilteredSales = filteredSales.reduce((sum, item) => {
    return sum + Number(getSale(item).total || 0);
  }, 0);

  const netTotalFilteredSales = filteredSales.reduce((sum, item) => {
    const sale = getSale(item);

    return sum + Number(sale.NetTotal ?? sale.total ?? 0);
  }, 0);

  const totalQty = filteredSales.reduce((sum, item) => {
    return sum + Number(getSale(item).quantity || 0);
  }, 0);

  // --------------------------------------------------
  // DELETE SALE DATA
  // --------------------------------------------------

  const deleteRowData = async (item) => {
    if (!currentUserId) {
      toast.error("Please login first");
      return;
    }

    // Check permission before deleting.
    if (!canDeleteSale(item)) {
      toast.error("You can only delete your own sale data");
      return;
    }

    const confirmed = window.confirm(
      isCreator
        ? "As group creator, you can delete this sale data. Continue?"
        : "Are you sure you want to delete your sale data?",
    );

    if (!confirmed) return;

    try {
      setLoadingDelete(true);
      setDeletingId(item.id);

      const { error } = await supabase
        .from("company_sale_group_detail_create_data")
        .delete()
        .eq("id", item.id);

      if (error) throw error;

      toast.success("Sale data deleted successfully");

      await fetchGroupData();
    } catch (error) {
      console.error("Delete sale error:", error);
      toast.error(error.message || "Failed to delete sale data");
    } finally {
      setLoadingDelete(false);
      setDeletingId(null);
    }
  };

  // --------------------------------------------------
  // TARGET MODAL
  // --------------------------------------------------

  // const handleOpenModal = (type) => {
  //   setModalType(type);
  //   setIncomeAmount("");
  // };

  // const handleCloseModal = () => {
  //   setModalType(null);
  //   setIncomeAmount("");
  // };

  // const handleSubmitTarget = async () => {
  //   if (!currentUserId) {
  //     toast.error("Please login first");
  //     return;
  //   }

  //   const amount = Number(incomeAmount);

  //   if (!incomeAmount || !Number.isFinite(amount) || amount <= 0) {
  //     toast.error("Please enter a valid target amount");
  //     return;
  //   }

  //   try {
  //     setLoadingTarget(true);

  //     // Find the current user's selected-month group records.
  //     const { data: groups, error: groupError } = await supabase
  //       .from("company_sale_group_detail_create")
  //       .select("id, group_member_target, group_month")
  //       .eq("group_id", groupId)
  //       .eq("group_year", selectedYear)
  //       .in("group_month", selectedMonths)
  //       .order("created_at", { ascending: true });

  //     if (groupError) throw groupError;

  //     if (!groups || groups.length === 0) {
  //       toast.error("Selected month group not found");
  //       return;
  //     }

  //     // Update the latest selected month record.
  //     // This changes one month's target, not the total of all months.
  //     const groupRecord = groups[groups.length - 1];

  //     const updatedMembers = [...(groupRecord.group_member_target || [])];

  //     const memberIndex = updatedMembers.findIndex(
  //       (member) => member.member_id === currentUserId,
  //     );

  //     if (memberIndex === -1) {
  //       toast.error("Your member target was not found");
  //       return;
  //     }

  //     const currentTarget = Number(
  //       updatedMembers[memberIndex].member_target || 0,
  //     );

  //     const targetDelta = modalType === "add" ? amount : -amount;

  //     const newTarget = Math.max(0, currentTarget + targetDelta);

  //     updatedMembers[memberIndex] = {
  //       ...updatedMembers[memberIndex],
  //       member_target: String(newTarget),
  //     };

  //     const { error: updateError } = await supabase
  //       .from("company_sale_group_detail_create")
  //       .update({
  //         group_member_target: updatedMembers,
  //       })
  //       .eq("id", groupRecord.id);

  //     if (updateError) throw updateError;

  //     toast.success("Target updated successfully");

  //     handleCloseModal();
  //     await fetchGroupData();
  //   } catch (error) {
  //     console.error("Update target error:", error);
  //     toast.error(error.message || "Failed to update target");
  //   } finally {
  //     setLoadingTarget(false);
  //   }
  // };

  // --------------------------------------------------
  // LOADING
  // --------------------------------------------------

  if (loading && groupData.groups.length === 0) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-slate-600 border-t-yellow-400 rounded-full animate-spin mx-auto" />
          <p className="mt-4 text-gray-300">Loading sales data...</p>
        </div>
      </div>
    );
  }

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  const getSaleDateKey = (dateValue) => {
    if (!dateValue) return "";

    // Supports 8.9.2026 and 2026-09-08
    const value = String(dateValue).split(" ")[0];

    if (value.includes(".")) {
      const [day, month, year] = value.split(".");
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";

    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  };

  const getTodayDateKey = () => {
    const today = new Date();

    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  };

  const getTodayFormatted = () => {
    if (!selectedMonths?.length) return "";

    const monthNumbers = selectedMonths
      .map((month) => months.indexOf(month))
      .filter((month) => month !== -1)
      .sort((a, b) => a - b);

    if (!monthNumbers.length) return "";

    const firstMonth = monthNumbers[0] + 1;
    const lastMonth = monthNumbers[monthNumbers.length - 1] + 1;

    const today = new Date();
    const currentDay = today.getDate();

    const endDay =
      selectedYear === today.getFullYear() && lastMonth === today.getMonth() + 1
        ? currentDay
        : new Date(selectedYear, lastMonth, 0).getDate();

    const weekday = new Date(
      selectedYear,
      lastMonth - 1,
      endDay,
    ).toLocaleDateString("en-US", { weekday: "long" });

    return `1.${firstMonth}.${selectedYear} to ${endDay}.${lastMonth}.${selectedYear} (${weekday})`;
  };

  const buildCopyText = (member = null) => {
    const allSales = groupData?.salesData || [];

    // Member ID uses Sale For first, then Uploaded By
    const memberSales = member
      ? allSales.filter((item) => {
          const sale = getSale(item);
          return (
            (sale.SaleForUser_id || sale.UploadUser_id) === member.member_id
          );
        })
      : allSales;

    const todayKey = getTodayDateKey();
    // console.log(getTodayDateKey());

    const todaySales = memberSales.filter((item) => {
      const sale = getSale(item);
      return getSaleDateKey(sale.createDate) === todayKey;
    });

    const totalSale = memberSales.reduce((sum, item) => {
      const sale = getSale(item);
      return sum + Number(sale.NetTotal ?? sale.total ?? 0);
    }, 0);

    const todaySale = todaySales.reduce((sum, item) => {
      const sale = getSale(item);
      return sum + Number(sale.NetTotal ?? sale.total ?? 0);
    }, 0);

    const previousSale = totalSale - todaySale;

    const target = member
      ? Number(member.member_target || 0)
      : (memberProgress || []).reduce(
          (sum, item) => sum + Number(item.target || 0),
          0,
        );

    const remaining = Math.max(target - totalSale, 0);
    const achievement =
      target > 0 ? ((totalSale / target) * 100).toFixed(2) : "0.00";

    // Group product quantities
    const productMap = {};

    memberSales.forEach((item) => {
      const sale = getSale(item);
      const productName = sale.productName || "Unknown Product";
      const quantity = Number(sale.quantity || 0);

      productMap[productName] = (productMap[productName] || 0) + quantity;
    });

    const productText = Object.entries(productMap)
      .map(([name, quantity]) => `${name} -${formatNumber(quantity)}`)
      .join("\n");

    const memberTitle = member ? member.member_name : "ALL MEMBERS";

    return `${memberTitle}
${getTodayFormatted()}

${productText || "No product sales"}

      Today Sale: ${formatNumber(todaySale)}
      Total Sale: ${formatNumber(totalSale)}
      Previous Sale: ${formatNumber(previousSale)}
      Target: ${formatNumber(target)}
      Remaining: ${formatNumber(remaining)}
      Achievement: ${achievement}%`;
  };

  const handleCopySales = async (member = null) => {
    try {
      await navigator.clipboard.writeText(buildCopyText(member));
      toast.success(
        member
          ? `${member.member_name} sales copied!`
          : "All members sales copied!",
      );
    } catch (error) {
      console.error("Copy error:", error);
      toast.error("Unable to copy. Please check browser permissions.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white p-4 md:p-6">
      {/* HEADER */}
      <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">
            Company Sale Dashboard
          </h1>

          <p className="text-gray-400 mt-1">{groupName}</p>

          {isCreator && (
            <span className="inline-block mt-2 px-3 py-1 rounded-full text-xs font-bold bg-yellow-500 text-black">
              GROUP CREATOR
            </span>
          )}
        </div>

        <button
          onClick={() => nav(-1)}
          className="px-5 py-2 rounded-xl bg-slate-700 hover:bg-slate-600"
        >
          Back
        </button>
      </div>
      <button
        type="button"
        onClick={() => handleCopySales()}
        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-yellow-500 hover:bg-yellow-400 text-black font-semibold text-sm transition"
      >
        <MdContentCopy size={18} />
        Copy All Members
      </button>
      {/* SUMMARY */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
        <div className="bg-slate-800 rounded-2xl p-6">
          <p className="text-gray-400">
            Total Target ({selectedMonths.length} months)
          </p>

          <h2 className="text-3xl md:text-4xl font-bold text-blue-400 mt-3">
            {formatNumber(totalTarget)}
          </h2>
        </div>

        <div className="bg-slate-800 rounded-2xl p-6">
          <p className="text-gray-400">Total Sales</p>

          <h2 className="text-3xl md:text-4xl font-bold text-green-400 mt-3">
            {formatNumber(totalSales)}
          </h2>
        </div>

        <div className="bg-slate-800 rounded-2xl p-6">
          <p className="text-gray-400">Remaining Target</p>

          <h2
            className={`text-3xl md:text-4xl font-bold mt-3 ${
              remainingTarget > 0 ? "text-orange-400" : "text-green-400"
            }`}
          >
            {formatNumber(remainingTarget)} MMK
          </h2>

          <p className="mt-4 text-lg font-semibold text-cyan-400">
            Progress: {totalPercentage}%
          </p>
        </div>
      </div>

      {/* FILTERS */}
      <div className="bg-slate-800 rounded-2xl p-5 mb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {/* YEAR */}
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="bg-slate-700 rounded-xl p-3 outline-none"
          >
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>

          {/* MONTH */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMonth((previous) => !previous)}
              className="w-full bg-slate-700 rounded-xl p-3 text-left"
            >
              {selectedMonths.join(", ")}
              <span className="float-right">▼</span>
            </button>

            {openMonth && (
              <div className="absolute z-50 mt-2 w-full bg-slate-800 rounded-xl shadow-lg border border-slate-600 max-h-64 overflow-y-auto">
                <div className="p-3 text-xs text-gray-400 border-b border-slate-700">
                  Select maximum 3 months
                </div>

                {months.map((month) => {
                  const checked = selectedMonths.includes(month);

                  return (
                    <label
                      key={month}
                      className="flex items-center gap-3 px-4 py-3 hover:bg-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleMonthChange(month)}
                        className="accent-yellow-400"
                      />

                      {month}
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* MEMBER */}
          <select
            value={selectedUser}
            onChange={(e) => setSelectedUser(e.target.value)}
            className="bg-slate-700 rounded-xl p-3 outline-none"
          >
            <option value="all">All Members</option>

            {groupData.group_member_target.map((member) => (
              <option key={member.member_id} value={member.member_id}>
                {member.member_name}
              </option>
            ))}
          </select>

          {/* PRODUCT */}
          <select
            value={selectedProduct}
            onChange={(e) => setSelectedProduct(e.target.value)}
            className="bg-slate-700 rounded-xl p-3 outline-none"
          >
            <option value="all">All Products</option>

            {productOptions.map((product) => (
              <option key={product} value={product}>
                {product}
              </option>
            ))}
          </select>

          {/* CUSTOMER */}
          <select
            value={selectedCustomer}
            onChange={(e) => setSelectedCustomer(e.target.value)}
            className="bg-slate-700 rounded-xl p-3 outline-none"
          >
            <option value="all">All Customers</option>

            {customerOptions.map((customer) => (
              <option key={customer} value={customer}>
                {customer}
              </option>
            ))}
          </select>

          {/* PAYMENT */}
          <select
            value={selectedPayMent}
            onChange={(e) => setSelectedPayMent(e.target.value)}
            className="bg-slate-700 rounded-xl p-3 outline-none"
          >
            <option value="all">All Payment Methods</option>
            <option value="cash">Cash Method</option>
            <option value="credit">Credit Method</option>
          </select>
        </div>

        <p className="text-xs text-gray-400 mt-3">
          Selected months: {selectedMonths.length}/3
        </p>
      </div>

      {/* MEMBER PROGRESS */}
      <div className="bg-slate-800 rounded-2xl shadow-lg p-5 md:p-6 mt-6">
        <h2 className="text-xl md:text-2xl font-bold mb-6">
          👥 Member Progress
        </h2>

        {memberProgress.length === 0 ? (
          <p className="text-gray-400 text-center py-8">
            No member targets found for selected months.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {memberProgress.map((member) => (
              <div
                key={member.member_id}
                className="bg-slate-900 rounded-2xl p-5 border border-slate-700"
              >
                <div className="flex justify-between items-start gap-3">
                  <div>
                    <h3 className="text-lg font-bold">{member.member_name}</h3>
                    <button
                      type="button"
                      onClick={() => handleCopySales(member)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-yellow-500 hover:text-black text-yellow-400 text-xs font-semibold transition"
                    >
                      <MdContentCopy size={15} />
                      Copy
                    </button>

                    <p className="text-sm text-gray-400 mt-1">
                      Target: {formatNumber(member.target)} MMK
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-green-400 font-semibold">
                      {formatNumber(member.sales)} MMK
                    </p>

                    <p className="text-xs text-gray-400">Sales</p>
                  </div>
                </div>

                {/* PROGRESS BAR */}
                <div className="mt-5">
                  <div className="flex justify-between text-sm mb-2">
                    <span>Progress</span>

                    <span>{member.percent.toFixed(1)}%</span>
                  </div>

                  <div className="w-full h-3 rounded-full bg-slate-700 overflow-hidden">
                    <div
                      className={`h-3 rounded-full transition-all duration-500 ${
                        member.percent >= 100
                          ? "bg-green-500"
                          : member.percent >= 70
                            ? "bg-blue-500"
                            : member.percent >= 40
                              ? "bg-yellow-500"
                              : "bg-red-500"
                      }`}
                      style={{
                        width: `${Math.min(member.percent, 100)}%`,
                      }}
                    />
                  </div>
                </div>

                {/* DETAILS BUTTON */}
                <button
                  onClick={() =>
                    setOpenMember(
                      openMember === member.member_id ? null : member.member_id,
                    )
                  }
                  className="w-full mt-4 py-2 rounded-lg bg-yellow-500 text-black font-semibold hover:bg-yellow-400 transition"
                >
                  {openMember === member.member_id
                    ? "▲ Close Details"
                    : "▼ Open Details"}
                </button>

                {/* DETAILS */}
                {openMember === member.member_id && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5">
                    <div className="bg-slate-800 rounded-xl p-3 text-center">
                      <p className="text-xs text-gray-400">Target</p>

                      <p className="font-bold text-blue-400 mt-1">
                        {formatNumber(member.target)}
                      </p>
                    </div>

                    <div className="bg-slate-800 rounded-xl p-3 text-center">
                      <p className="text-xs text-gray-400">Sales</p>

                      <p className="font-bold text-green-400 mt-1">
                        {formatNumber(member.sales)}
                      </p>
                    </div>

                    <div className="bg-slate-800 rounded-xl p-3 text-center">
                      <p className="text-xs text-gray-400">Remaining</p>

                      <p className="font-bold text-orange-400 mt-1">
                        {formatNumber(member.remaining)}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* TARGET UPDATE */}
      {/* <div className="bg-slate-800 rounded-2xl p-5 mt-6">
        <h2 className="text-lg font-bold mb-3">Update My Target</h2>

        <p className="text-sm text-gray-400 mb-4">
          Target changes will be applied to the latest selected month.
        </p>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => handleOpenModal("add")}
            className="px-5 py-2 rounded-lg bg-green-600 hover:bg-green-500 font-semibold"
          >
            + Add Target
          </button>

          <button
            onClick={() => handleOpenModal("minus")}
            className="px-5 py-2 rounded-lg bg-red-600 hover:bg-red-500 font-semibold"
          >
            - Reduce Target
          </button>
        </div>
      </div> */}

      {/* TARGET MODAL */}
      {/* {modalType && (
        <div className="fixed inset-0 z-[100] bg-black/70 flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">
              {modalType === "add" ? "Add Target" : "Reduce Target"}
            </h2>

            <input
              type="number"
              min="1"
              value={incomeAmount}
              onChange={(e) => setIncomeAmount(e.target.value)}
              placeholder="Enter amount"
              className="w-full bg-slate-700 rounded-xl p-3 outline-none mb-4"
            />

            <div className="flex gap-3">
              <button
                onClick={handleCloseModal}
                disabled={loadingTarget}
                className="flex-1 py-3 rounded-lg bg-slate-600 hover:bg-slate-500"
              >
                Cancel
              </button>

              <button
                onClick={handleSubmitTarget}
                disabled={loadingTarget}
                className="flex-1 py-3 rounded-lg bg-yellow-500 text-black font-bold hover:bg-yellow-400 disabled:opacity-50"
              >
                {loadingTarget ? "Saving..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )} */}

      {/* SALES TABLE */}
      <div className="bg-slate-800 rounded-2xl shadow-xl mt-8 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 md:px-6 py-5 border-b border-slate-700">
          <div>
            <h2 className="text-xl md:text-2xl font-bold">📋 Sales List</h2>

            <p className="text-xs text-gray-400 mt-1">
              {filteredSales.length} sales records
            </p>
          </div>

          <div className="text-green-400 font-bold text-lg md:text-xl">
            {formatNumber(netTotalFilteredSales)} MMK
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-[1100px] w-full">
            <thead className="bg-slate-900">
              <tr>
                <th className="px-5 py-4 text-left">Customer</th>
                <th className="px-5 py-4 text-left">Product</th>
                <th className="px-5 py-4 text-right">Price (MMK)</th>
                <th className="px-5 py-4 text-center">Qty</th>
                <th className="px-5 py-4 text-right">Total & Payment</th>
                <th className="px-5 py-4 text-right">Net Total (MMK)</th>
                <th className="px-5 py-4 text-center">Date</th>
                <th className="px-5 py-4 text-center">Member Details</th>
                <th className="px-5 py-4 text-center">Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredSales.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-10 text-gray-400">
                    No sales found.
                  </td>
                </tr>
              ) : (
                filteredSales.map((item) => {
                  const sale = getSale(item);
                  // console.log(sale);

                  const isUploader = sale.UploadUser_id === currentUserId;
                  const isSaleForUser = sale.SaleForUser_id === currentUserId;
                  const canDelete = isCreator || isUploader || isSaleForUser;

                  return (
                    <tr
                      key={item.id}
                      className={`border-b transition ${
                        isUploader && isSaleForUser
                          ? "bg-yellow-500/10 border-yellow-500/30 hover:bg-yellow-500/20"
                          : isUploader
                            ? "bg-blue-500/10 border-blue-500/30 hover:bg-blue-500/20"
                            : isSaleForUser
                              ? "bg-purple-500/10 border-purple-500/30 hover:bg-purple-500/20"
                              : "border-slate-700 hover:bg-slate-700/40"
                      }`}
                    >
                      <td className="px-5 py-4 whitespace-nowrap font-medium">
                        {sale.customer_name || "-"}
                      </td>

                      <td className="px-5 py-4">{sale.productName || "-"}</td>

                      <td className="px-5 py-4 text-right">
                        {formatNumber(sale.price)}
                      </td>

                      <td className="px-5 py-4 text-center">
                        {formatNumber(sale.quantity)}
                      </td>

                      <td className="px-5 py-4 text-right">
                        <p>{formatNumber(sale.total)}</p>

                        <div className="flex justify-end gap-1 text-xs text-gray-400">
                          <span>{sale.paymentMethod || "-"}</span>
                          <span>({sale.cashPercent || 0}%)</span>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-right font-semibold text-green-400">
                        {formatNumber(sale.NetTotal ?? sale.total)}
                      </td>

                      <td className="px-5 py-4 text-center text-gray-300 whitespace-nowrap">
                        {sale.createDate || "-"}
                      </td>

                      {/* UPLOADED BY + SALE FOR */}
                      <td className="px-4 py-3 text-sm">
                        <div className="flex flex-col gap-1">
                          <span className="text-purple-300">
                            {sale.SaleForUserName || sale.UploadUserName || "-"}
                          </span>

                          <span className="text-yellow-400">
                            <span className="text-gray-500 text-xs text-[10px] ml-1 text-nowrap">
                              Uploaded{" "}
                              <span className="font-semibold text-yellow-400">
                                {sale.UploadUserName || "-"}
                              </span>
                            </span>
                          </span>
                        </div>
                      </td>

                      {/* ACTION */}
                      <td className="px-5 py-4 text-center">
                        {canDelete ? (
                          <button
                            type="button"
                            onClick={() => deleteRowData(item)}
                            disabled={loadingDelete}
                            title={
                              isCreator
                                ? "Creator can delete all sales"
                                : "Delete your own sale"
                            }
                            className="px-3 py-2 rounded-lg bg-red-500 hover:bg-red-600 disabled:opacity-50 transition"
                          >
                            {loadingDelete && deletingId === item.id ? (
                              <span className="block w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                            ) : (
                              <MdDeleteForever size={20} />
                            )}
                          </button>
                        ) : (
                          <span className="text-gray-600">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            <tfoot className="bg-slate-950">
              <tr>
                <td colSpan={3} className="px-5 py-4 text-center font-bold">
                  Filtered Total
                </td>

                <td className="px-5 py-4 text-center text-blue-400 font-bold text-lg">
                  {formatNumber(totalQty)}
                </td>

                <td className="px-5 py-4 text-right text-green-400 font-bold">
                  {formatNumber(totalFilteredSales)}
                </td>

                <td className="px-5 py-4 text-right text-green-400 font-bold">
                  {formatNumber(netTotalFilteredSales)}
                </td>

                <td colSpan={3} />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};

export default CompanySaleListGroup;
