import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../../../components/authComponent/context/AuthContext";
import { LuCalendarCog } from "react-icons/lu";
import { supabase } from "../../../../supabaseClient";
import { v4 as uuidv4 } from "uuid";
import { MdDeleteForever } from "react-icons/md";
import { MdAutoDelete } from "react-icons/md";
import { VscLoading } from "react-icons/vsc";
import LoadingImageComponent from "../../../components/lottiesComponent/LoadingImage.component";
const CompanySaleListGroup = () => {
  const { session } = useAuth();
  const location = useLocation();
  const startYear = 2025;
  const endYear = new Date().getFullYear();
  const nav = useNavigate();
  const [groupData, setGroupData] = useState(null);
  const [selectedUser, setSelectedUser] = useState("all");
  const [selectedCustomer, setSelectedCustomer] = useState("all");
  const [selectedProduct, setSelectedProduct] = useState("all");
  const [selectedPayMent, setSelectedPayMent] = useState("all");

  const currentMonth = new Date().toLocaleString("default", {
    month: "long",
  });

  const [selectedMonths, setselectedMonths] = useState([currentMonth]);
  const [openMonth, setOpenMonth] = useState(false);

  const [modalType, setModalType] = useState(null); // 'add' or 'minus'
  const [incomeAmount, setIncomeAmount] = useState("");
  const [openMember, setOpenMember] = useState(null);
  const [selectedYear, setSelectedYear] = useState(endYear);
  const years = Array(endYear - startYear + 1)
    .fill(0)
    .map((_, i) => startYear + i);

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

  const fetchGroupData = async () => {
    try {
      // ============================
      // Fetch selected month groups
      // ============================
      const { data: groups, error: groupError } = await supabase
        .from("company_sale_group_detail_create")
        .select("*")
        .eq("group_id", location.state.group_id)
        .eq("group_year", selectedYear)
        .in("group_month", selectedMonths)
        .order("created_at", { ascending: true });

      if (groupError) {
        console.error(groupError);
        setGroupData(null);
        return;
      }

      if (!groups || groups.length === 0) {
        setGroupData({
          groups: [],
          group_member_target: [],
          salesData: [],
        });
        return;
      }

      // ============================
      // Get all group ids
      // ============================
      const groupIds = groups.map((item) => item.id);

      // ============================
      // Fetch all sales
      // ============================
      const { data: sales, error: salesError } = await supabase
        .from("company_sale_group_detail_create_data")
        .select("*")
        .in("group_detail_create_id", groupIds)
        .order("id", { ascending: false });

      if (salesError) {
        console.error(salesError);
      }

      // ============================
      // Merge member targets
      // ============================
      const targetMap = {};

      groups.forEach((group) => {
        (group.group_member_target || []).forEach((member) => {
          if (!targetMap[member.member_id]) {
            targetMap[member.member_id] = {
              ...member,
              member_target: Number(member.member_target || 0),
            };
          } else {
            targetMap[member.member_id].member_target += Number(
              member.member_target || 0,
            );
          }
        });
      });

      setGroupData({
        groups,
        group_member_target: Object.values(targetMap),
        salesData: sales || [],
      });
    } catch (err) {
      console.error(err);
    }
  };
  useEffect(() => {
    fetchGroupData();

    const channel = supabase
      .channel(`company-sale-${location.state.group_id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "company_sale_group_detail_create",
          filter: `group_id=eq.${location.state.group_id}`,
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
  }, [location.state.group_id, selectedMonths, selectedYear]);
  // const totalSales =
  //   groupData?.salesData?.reduce((sum, item) => {
  //     return sum + Number(item.group_detail_create_data_list.total || 0);
  //   }, 0) || 0;
  // const totalTarget =
  //   groupData?.group_member_target?.reduce((sum, member) => {
  //     return sum + Number(member.member_target || 0);
  //   }, 0) || 0;

  // this is new
  // console.log(selectedCustomer);

  const filteredSales =
    selectedUser === "all" &&
    selectedCustomer === "all" &&
    selectedProduct === "all" &&
    selectedPayMent === "all" &&
    selectedMonths.includes("all")
      ? groupData?.salesData || []
      : groupData?.salesData?.filter((item) => {
          const sale = item.group_detail_create_data_list;

          const userMatch =
            selectedUser === "all" || sale.UploadUser_id === selectedUser;

          const PaymentMatch =
            selectedPayMent === "all" || sale.paymentMethod === selectedPayMent;

          const customerMatch =
            selectedCustomer === "all" ||
            sale.customer_name === selectedCustomer;

          const dateMatch =
            selectedProduct === "all" || sale.productName === selectedProduct;

          return userMatch && customerMatch && dateMatch && PaymentMatch;
        }) || [];
  // console.log(filteredSales);
  // console.log(selectedPayMent);

  const totalFilteredSales = filteredSales.reduce((sum, item) => {
    const total = Number(item.group_detail_create_data_list.total);

    return sum + (isNaN(total) ? 0 : total);
  }, 0);
  const netTotalFilteredSales = filteredSales.reduce((sum, item) => {
    const Nettotal = Number(item.group_detail_create_data_list.NetTotal);

    return sum + (isNaN(Nettotal) ? 0 : Nettotal);
  }, 0);
  const totalQty = filteredSales.reduce(
    (sum, item) =>
      sum + Number(item.group_detail_create_data_list.quantity || 0),
    0,
  );

  const totalSales =
    groupData?.salesData?.reduce((sum, item) => {
      // console.log(item.group_detail_create_data_list);

      return sum + Number(item.group_detail_create_data_list.NetTotal || 0);
    }, 0) || 0;

  const totalTarget =
    groupData?.group_member_target?.reduce((sum, item) => {
      const target = Number(item.member_target);
      return sum + (isNaN(target) ? 0 : target);
    }, 0) || 0;

  const remainingTarget = totalTarget - totalSales;
  const totalPercentage =
    totalTarget > 0 ? ((totalSales / totalTarget) * 100).toFixed(1) : 0;

  // Build memberExpenses map
  const memberSales = {};
  // console.log(groupData);

  groupData?.salesData?.forEach((item) => {
    const sale = item.group_detail_create_data_list;

    // console.log(sale);

    const id = sale.UploadUser_id;
    const total = Number(sale.NetTotal);

    memberSales[id] = (memberSales[id] || 0) + total;
  });

  const [loading, setLoading] = useState(false);

  const handleOpenModal = (type) => {
    setModalType(type); // 'add' or 'minus'
    setIncomeAmount("");
  };
  const handleCloseModal = () => {
    setModalType(null);
    setIncomeAmount("");
    setLoading(false);
  };

  const handleSubmitTarget = async () => {
    setLoading(true);

    if (!incomeAmount || isNaN(incomeAmount)) {
      toast.error("Invalid target amount");
      setLoading(false);
      return;
    }

    const targetDelta = (modalType === "add" ? 1 : -1) * Number(incomeAmount);

    // Get current group
    const { data: groupRecord, error } = await supabase
      .from("company_sale_group_detail_create")
      .select("id, group_member_target")
      .eq("group_id", location.state.group_id)
      .eq("group_month", selectedMonths)
      .eq("group_year", selectedYear)
      .maybeSingle();

    if (error || !groupRecord) {
      toast.error("Group not found");
      setLoading(false);
      return;
    }

    // Copy target array
    const updatedMembers = [...(groupRecord.group_member_target || [])];

    // Find current member
    const memberIndex = updatedMembers.findIndex(
      (member) => member.member_id === session.user.id,
    );

    if (memberIndex === -1) {
      toast.error("Member not found");
      setLoading(false);
      return;
    }

    // Current target
    const currentTarget =
      Number(updatedMembers[memberIndex].member_target) || 0;

    // New target
    const newTarget = Math.max(0, currentTarget + targetDelta);

    updatedMembers[memberIndex] = {
      ...updatedMembers[memberIndex],
      member_target: newTarget.toString(),
    };

    // Update Supabase
    const { error: updateError } = await supabase
      .from("company_sale_group_detail_create")
      .update({
        group_member_target: updatedMembers,
      })
      .eq("id", groupRecord.id);

    if (updateError) {
      console.error(updateError);
      toast.error("Failed to update target");
    } else {
      toast.success("Target updated successfully");
    }

    handleCloseModal();
    setLoading(false);
  };
  // const gotoPDFFunction = () => {
  //   if (selectedUser !== session.user.id) {
  //     toast.error("Please select a member to export PDF.");
  //     return;
  //   } else {
  //     nav(`/public-saving-group/export-userPDF`, {
  //       state: {
  //         incomeData: groupData?.group_member_income_data?.find(
  //           (item) => item.member_id == selectedUser,
  //         ),
  //         outcomeData: filteredOutcome,
  //         months: selectedMonths,
  //         groupName: location.state.group_name,
  //       },
  //     });
  //   }
  // };

  const [loadingDelete, setLoadingDelete] = useState(false);

  const deleteRowData = async (outcome) => {
    setLoadingDelete(true);
    // console.log("Delete row data clicked", outcome);
    if (
      outcome.group_detail_create_data_list.UploadUser_id !== session.user.id
    ) {
      toast.error("You can only delete your own outcomes.");
    } else {
      const { error } = await supabase
        .from("company_sale_group_detail_create_data")
        .delete()
        .eq("id", outcome.id);

      if (error) {
        console.error("Error deleting row:", error);
        toast.error("Failed to delete outcome");
      } else {
        // Refresh the data after deletion
        await fetchGroupData();
        toast.success("Your Sale List deleted successfully");
      }
    }
    setLoadingDelete(false);
  };
  // const groupSummeryPdf = () => {
  //   console.log("pdf");
  //   nav(`/public-saving-group/export-summeryPDF`, {
  //     state: {
  //       incomeData: totalIncome,
  //       outcomeData: filteredOutcome,
  //       months: selectedMonths,
  //       groupName: location.state.group_name,
  //     },
  //   });
  // };
  // console.log(groupData);

  const memberProgress =
    groupData?.group_member_target?.map((member) => {
      const target = Number(member.member_target || 0);
      const sales = memberSales[member.member_id] || 0;

      const remaining = Math.max(target - sales, 0);

      const percent = target > 0 ? Math.min((sales / target) * 100, 100) : 0;

      return {
        ...member,
        target,
        sales,
        remaining,
        percent,
      };
    }) || [];
  return (
    <div>
      <div className="min-h-screen bg-slate-900 text-white p-6">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold">Company Sale Dashboard</h1>

            <p className="text-gray-400 mt-1">{location.state.group_name}</p>
          </div>

          <button
            onClick={() => nav(-1)}
            className="px-5 py-2 rounded-xl bg-slate-700 hover:bg-slate-600"
          >
            Back
          </button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
          {/* Target */}

          <div className="bg-slate-800 rounded-2xl p-6 shadow-lg">
            <p className="text-gray-400">Monthly Target</p>

            <h1 className="text-4xl font-bold text-blue-400 mt-3">
              {totalTarget.toLocaleString()}
            </h1>
          </div>

          {/* Sales */}

          <div className="bg-slate-800 rounded-2xl p-6 shadow-lg">
            <p className="text-gray-400">Total Sales</p>

            <h1 className="text-4xl font-bold text-green-400 mt-3">
              {totalSales.toLocaleString()}
            </h1>
          </div>

          {/* Remaining */}

          <div className="bg-slate-800 rounded-2xl p-6 shadow-lg">
            <p className="text-gray-400">Remaining Target</p>

            <h1
              className={`text-4xl font-bold mt-3 ${
                remainingTarget > 0 ? "text-orange-400" : "text-green-400"
              }`}
            >
              {remainingTarget.toLocaleString()} MMK
            </h1>

            <p className="mt-4 text-lg font-semibold text-cyan-400">
              Progress: {totalPercentage}%
            </p>
          </div>
        </div>

        {/* Filter */}
        <div className="bg-slate-800 rounded-2xl p-5 mb-8">
          <div className="grid md:grid-cols-5 gap-4">
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="bg-slate-700 rounded-xl p-3"
            >
              {years.map((year) => (
                <option key={year}>{year}</option>
              ))}
            </select>

            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMonth(!openMonth)}
                className="w-full bg-slate-700 rounded-xl p-3 text-left"
              >
                {selectedMonths.join(", ")}
              </button>

              {openMonth && (
                <div className="absolute z-50 mt-2 w-full bg-slate-800 rounded-xl shadow-lg border border-slate-600 max-h-64 overflow-y-auto">
                  {months.map((month) => {
                    const checked = selectedMonths.includes(month);

                    return (
                      <label
                        key={month}
                        className="flex items-center gap-3 px-4 py-2 hover:bg-slate-700 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            if (checked) {
                              if (selectedMonths.length > 1) {
                                setselectedMonths(
                                  selectedMonths.filter((m) => m !== month),
                                );
                              }
                            } else {
                              if (selectedMonths.length < 3) {
                                setselectedMonths([...selectedMonths, month]);
                              } else {
                                alert("Maximum 3 months");
                              }
                            }
                          }}
                        />

                        {month}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <select
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
              className="bg-slate-700 rounded-xl p-3"
            >
              <option value="all">All Members</option>

              {groupData?.group_member_target?.map((member) => (
                <option key={member.member_id} value={member.member_id}>
                  {member.member_name}
                </option>
              ))}
            </select>
            <select
              value={selectedProduct}
              onChange={(e) => setSelectedProduct(e.target.value)}
              className="bg-slate-700 rounded-xl p-3"
            >
              <option value="all">All Products</option>

              {[
                ...new Set(
                  groupData?.salesData?.map(
                    (item) => item.group_detail_create_data_list.productName,
                  ),
                ),
              ].map((productName) => (
                <option key={productName} value={productName}>
                  {productName}
                </option>
              ))}
            </select>
            <select
              value={selectedCustomer}
              onChange={(e) => setSelectedCustomer(e.target.value)}
              className="bg-slate-700 rounded-xl p-3"
            >
              <option value="all">All Customer</option>

              {[
                ...new Set(
                  groupData?.salesData?.map(
                    (item) => item.group_detail_create_data_list.customer_name,
                  ),
                ),
              ].map((customerName) => (
                <option key={customerName} value={customerName}>
                  {customerName}
                </option>
              ))}
            </select>
            <select
              value={selectedPayMent}
              onChange={(e) => setSelectedPayMent(e.target.value)}
              className="bg-slate-700 rounded-xl p-3"
            >
              <option value="all">All Payment Method</option>
              <option key="cash" value="cash">
                Cash Method
              </option>
              <option key="card" value="credit">
                Credit Method
              </option>
            </select>
          </div>
        </div>

        {/* Member Progress */}
        <div className="bg-slate-800 rounded-2xl shadow-lg p-6 mt-6">
          <h2 className="text-2xl font-bold mb-6">👥 Member Progress</h2>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {memberProgress.map((member) => (
              <div
                key={member.member_id}
                className="bg-slate-900 rounded-2xl p-5 border border-slate-700"
              >
                {/* Header */}
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="text-lg font-bold">{member.member_name}</h3>

                    <p className="text-sm text-gray-400">
                      Target : {member.target.toLocaleString()} MMK
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-green-400 font-semibold">
                      {member.sales.toLocaleString()} MMK
                    </p>

                    <p className="text-xs text-gray-400">Sales</p>
                  </div>
                </div>

                {/* Progress */}
                <div className="mt-5">
                  <div className="flex justify-between text-sm mb-2">
                    <span>Progress</span>
                    <span>{member.percent.toFixed(1)}%</span>
                  </div>

                  <div className="w-full h-3 rounded-full bg-slate-700">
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

                {/* Open / Close Button */}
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

                {/* Details */}
                {openMember === member.member_id && (
                  <div className="grid md:grid-cols-3 grid-cols-1 gap-3 mt-6">
                    <div className="bg-slate-800 rounded-xl p-3 text-center">
                      <p className="text-xs text-gray-400">Target</p>

                      <p className="font-bold text-blue-400">
                        {member.target.toLocaleString()}
                      </p>
                    </div>

                    <div className="bg-slate-800 rounded-xl p-3 text-center">
                      <p className="text-xs text-gray-400">Sales</p>

                      <p className="font-bold text-green-400">
                        {member.sales.toLocaleString()}
                      </p>
                    </div>

                    <div className="bg-slate-800 rounded-xl p-3 text-center">
                      <p className="text-xs text-gray-400">Remaining</p>

                      <p className="font-bold text-orange-400">
                        {member.remaining.toLocaleString()}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Sales Table */}
        <div className="bg-slate-800 rounded-2xl shadow-xl mt-8 overflow-hidden">
          {/* Header */}

          <div className="flex items-center justify-between px-6 py-5 border-b border-slate-700">
            <h2 className="text-2xl font-bold">📋 Sales List</h2>

            <div className="text-green-400 font-bold text-xl">
              {netTotalFilteredSales.toLocaleString()} MMK
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-slate-900">
                <tr>
                  <th className="px-5 py-4 text-left">Customer</th>

                  <th className="px-5 py-4 text-left">Product</th>
                  <th className="px-5 py-4 text-right">Price(MMK)</th>

                  <th className="px-5 py-4 text-center">Qty</th>
                  {/* <th className="px-5 py-4 text-center ">
                    PaymentMethod & Cash %
                  </th> */}

                  <th className="px-5 py-4 text-right">Total & Payment</th>
                  <th className="px-5 py-4 text-right">Net Total(MMK)</th>

                  <th className="px-5 py-4 text-center">Date</th>
                  <th className="px-5 py-4 text-center">Member</th>

                  <th className="px-5 py-4 text-center">Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredSales.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-10 text-gray-400">
                      No sales found.
                    </td>
                  </tr>
                ) : (
                  filteredSales.map((item) => {
                    const sale = item.group_detail_create_data_list;
                    const isCurrentUser =
                      sale.UploadUser_id === session.user.id;

                    return (
                      <tr
                        key={item.id}
                        className={`border-b transition ${
                          isCurrentUser
                            ? "bg-yellow-500/20 border-yellow-500 hover:bg-yellow-500/30"
                            : "border-slate-700 hover:bg-slate-700/40"
                        }`}
                      >
                        <td className="px-5 py-4 text-nowrap font-medium">
                          {sale.customer_name}
                        </td>

                        <td className="px-5 py-4 font-medium">
                          {sale.productName}
                        </td>
                        <td className="px-5 py-4 text-right">
                          {Number(sale.price).toLocaleString()}
                        </td>

                        <td className="px-5 py-4 text-center">
                          {sale.quantity}
                        </td>

                        <td className="px-5 py-4 text-end">
                          <p>{sale.total.toLocaleString()}</p>
                          <div className="  flex justify-end items-center">
                            <p>{sale?.paymentMethod} </p>{" "}
                            <p>({sale?.cashPercent}%)</p>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-end">
                          {sale.NetTotal.toLocaleString()}
                        </td>
                        <td className="px-5 py-4 text-center text-gray-300">
                          {sale.createDate}
                        </td>

                        <td className="px-5 py-4 text-center">
                          <span
                            className={`px-3 py-1 text-nowrap rounded-full text-sm ${
                              isCurrentUser
                                ? "bg-yellow-500 text-black font-bold"
                                : "bg-blue-500/20 text-blue-300"
                            }`}
                          >
                            {sale.UploadUserName}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-center">
                          {loadingDelete ? (
                            <div className="flex justify-center">
                              <div className="w-5 h-5 border-2 border-gray-300 border-t-red-500 rounded-full animate-spin"></div>
                            </div>
                          ) : (
                            <button
                              onClick={() => deleteRowData(item)}
                              className={`px-3 py-2 rounded-lg transition ${
                                isCurrentUser
                                  ? "bg-red-500 hover:bg-red-600"
                                  : "bg-gray-600 hover:bg-gray-700"
                              }`}
                            >
                              <MdDeleteForever size={20} />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

              <tfoot className="bg-slate-950">
                <tr>
                  <td colSpan={3} className="px-5 py-4 text-center  font-bold">
                    All Total
                  </td>

                  <td className="px-5 py-4 text-center text-blue-400 font-bold text-xl">
                    {totalQty.toLocaleString()}
                  </td>

                  <td className="px-5 py-4 text-right text-green-400 font-bold text-xl">
                    {totalFilteredSales.toLocaleString()}
                  </td>
                  <td className="px-5 py-4 text-right text-green-400 font-bold text-xl">
                    {netTotalFilteredSales.toLocaleString()}
                  </td>
                  <td colSpan={4}></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CompanySaleListGroup;
