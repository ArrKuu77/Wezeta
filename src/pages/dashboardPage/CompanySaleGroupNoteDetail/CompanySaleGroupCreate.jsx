import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { IoCloudUpload } from "react-icons/io5";
import { FaCalendarPlus } from "react-icons/fa";
import toast from "react-hot-toast";

import AuthLableInput from "../../../components/authComponent/AuthLableInput";
import { useAuth } from "../../../components/authComponent/context/AuthContext";
import { supabase } from "../../../../supabaseClient";
import LoadingImageComponent from "../../../components/lottiesComponent/LoadingImage.component";

const CompanySaleGroupCreate = () => {
  // --------------------------------------------------
  // BASIC STATE
  // --------------------------------------------------

  const location = useLocation();
  const navigate = useNavigate();
  const group = location.state;

  const { session } = useAuth();

  const currentUserId = session?.user?.id;
  const currentUserName =
    session?.user?.user_metadata?.full_name ||
    session?.user?.user_metadata?.name ||
    "Unknown User";

  const isGroupCreator =
    Boolean(currentUserId) && currentUserId === group?.group_creater;

  const [customer, setCustomer] = useState([]);
  const [products, setProducts] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");

  const [orders, setOrders] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState("");

  const [step, setStep] = useState(1);
  const [hasSubmittedIncome, setHasSubmittedIncome] = useState(false);

  const [loading, setLoading] = useState(false);
  const [productLoading, setProductLoading] = useState(true);

  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [select_category, setSelect_category] = useState("");

  // --------------------------------------------------
  // FORM
  // --------------------------------------------------

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm();

  const MonthlyTarget = useRef(null);
  const cashPercent = useRef(null);

  // --------------------------------------------------
  // DATE
  // --------------------------------------------------

  const now = new Date();

  const monthName = now.toLocaleString("default", {
    month: "long",
  });

  const endYear = now.getFullYear();

  // --------------------------------------------------
  // SALE OWNER
  // --------------------------------------------------

  const [selectedSaleUserId, setSelectedSaleUserId] = useState("");

  // Creator + group members
  const groupMembers = useMemo(() => {
    return group?.members || [];
  }, [group?.members]);

  // Set default Sale Owner to current user
  useEffect(() => {
    if (currentUserId) {
      setSelectedSaleUserId(currentUserId);
    }
  }, [currentUserId]);

  // Normal members cannot select another user
  const saleForUserId = isGroupCreator ? selectedSaleUserId : currentUserId;

  const selectedMember = groupMembers.find(
    (member) => member.user_id === saleForUserId,
  );

  const saleForUserName =
    saleForUserId === currentUserId
      ? currentUserName
      : selectedMember?.user_name || "Unknown Member";

  // --------------------------------------------------
  // CHECK MONTHLY TARGET
  // --------------------------------------------------

  const checkIncomeSubmitted = async (userId) => {
    if (!userId || !group?.group_id) {
      setHasSubmittedIncome(false);
      return;
    }

    try {
      setHasSubmittedIncome(false);

      const { data, error } = await supabase
        .from("company_sale_group_detail_create")
        .select("group_member_target")
        .eq("group_id", group.group_id)
        .eq("group_month", monthName)
        .eq("group_year", endYear)
        .maybeSingle();

      if (error) throw error;

      const alreadySubmitted =
        data?.group_member_target?.some((item) => item.member_id === userId) ||
        false;

      setHasSubmittedIncome(alreadySubmitted);
    } catch (error) {
      console.error("Check income error:", error);
      setHasSubmittedIncome(false);
    }
  };

  useEffect(() => {
    if (saleForUserId) {
      checkIncomeSubmitted(saleForUserId);
    }
  }, [saleForUserId, group?.group_id]);

  // --------------------------------------------------
  // FETCH CUSTOMERS AND PRODUCTS
  // --------------------------------------------------

  useEffect(() => {
    if (!group?.group_id) return;

    let mounted = true;

    const fetchCustomers = async () => {
      try {
        const { data, error } = await supabase
          .from("company-sale-create-new-customer")
          .select("customer_name")
          .eq("group_id", group.group_id);

        if (error) throw error;

        if (mounted) {
          setCustomer(data || []);
        }
      } catch (error) {
        console.error("Fetch customers error:", error);
        toast.error("Failed to load customers.");
      }
    };

    const fetchProducts = async () => {
      try {
        setProductLoading(true);

        const { data, error } = await supabase
          .from("company-products-table")
          .select("*")
          .eq("groud_id", group.group_id);

        if (error) throw error;

        if (mounted) {
          setProducts(data || []);
        }
      } catch (error) {
        console.error("Fetch products error:", error);
        toast.error("Failed to load products.");
      } finally {
        if (mounted) {
          setProductLoading(false);
        }
      }
    };

    fetchCustomers();
    fetchProducts();

    const channel = supabase
      .channel("company-sale-create-new-customer-realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "company-sale-create-new-customer",
          filter: `group_id=eq.${group.group_id}`,
        },
        () => {
          fetchCustomers();
        },
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, [group?.group_id]);

  // --------------------------------------------------
  // CUSTOMER SEARCH
  // --------------------------------------------------

  const filteredCustomers = customer.filter((cat) =>
    cat.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const handleCategorySelect = (label) => {
    setValue("category", label);
    setSelect_category(label);
    setStep(2);
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  // --------------------------------------------------
  // ADD ORDER
  // --------------------------------------------------

  const saveAllOrders = (data) => {
    const quantity = Number(data.quantity);
    const price = Number(data.price);

    if (!data.productName || !price || quantity <= 0) {
      toast.error("Please select a product and enter quantity.");
      return;
    }

    const now = new Date();

    const newOrder = {
      id: Date.now(),
      productName: data.productName,
      price,
      quantity,
      total: price * quantity,
      createDate: now.toLocaleDateString(),
    };

    setOrders((previousOrders) => {
      const existingProduct = previousOrders.find(
        (item) => item.productName === newOrder.productName,
      );

      if (existingProduct) {
        return previousOrders.map((item) =>
          item.productName === newOrder.productName
            ? {
                ...item,
                quantity: item.quantity + newOrder.quantity,
                total: item.price * (item.quantity + newOrder.quantity),
                createDate: now.toLocaleDateString(),
              }
            : item,
        );
      }

      return [...previousOrders, newOrder];
    });

    reset();
  };

  // --------------------------------------------------
  // SAVE TRANSACTION
  // --------------------------------------------------

  const handleUplodeFunction = async () => {
    setErrorMsg("");
    setSuccessMsg("");

    // Check login
    if (!currentUserId) {
      toast.error("Please login first.");
      return;
    }

    // Check group
    if (!group?.group_id) {
      toast.error("Group information is missing.");
      return;
    }

    // Determine Sale Owner
    const targetUserId = isGroupCreator ? selectedSaleUserId : currentUserId;

    // Check selected user belongs to this group
    const isValidMember =
      targetUserId === currentUserId ||
      groupMembers.some((member) => member.user_id === targetUserId);

    if (!targetUserId || !isValidMember) {
      toast.error("Invalid group member selected.");
      return;
    }

    // Check orders
    if (orders.length === 0) {
      toast.error("Please add at least one order.");
      return;
    }

    // Check monthly target
    if (!hasSubmittedIncome) {
      const targetValue = Number(MonthlyTarget.current?.value || 0);

      if (targetValue <= 0) {
        toast.error("Please enter a monthly target.");
        return;
      }
    }

    // Check payment method
    if (!paymentMethod) {
      toast.error("Please select a payment method.");
      return;
    }

    // Check cash percentage
    const selectedCashPercent = Number(cashPercent.current?.value || 0);

    if (
      paymentMethod === "cash" &&
      (selectedCashPercent <= 0 || selectedCashPercent > 100)
    ) {
      toast.error("Please select a valid cash percentage.");
      return;
    }

    try {
      setLoading(true);

      const targetMemberName = saleForUserName;

      // Monthly target information
      const memberTargetItem = {
        member_id: targetUserId,
        member_name: targetMemberName,
        member_target: Number(MonthlyTarget.current?.value || 0),
      };

      // Payment information
      const paymentData = {
        paymentMethod,
        cashPercent: paymentMethod === "cash" ? selectedCashPercent : 0,
      };

      // Find current month
      const { data: existingGroup, error: findError } = await supabase
        .from("company_sale_group_detail_create")
        .select("*")
        .eq("group_id", group.group_id)
        .eq("group_month", monthName)
        .eq("group_year", endYear)
        .maybeSingle();

      if (findError) throw findError;

      // Build transaction rows
      const createSaleRows = (groupDetailId) => {
        return orders.map((item) => {
          const subtotal = Number(item.total);

          const NetTotal =
            paymentData.paymentMethod === "cash"
              ? subtotal - (subtotal * paymentData.cashPercent) / 100
              : subtotal;

          return {
            group_detail_create_id: groupDetailId,

            group_detail_create_data_list: {
              ...item,
              ...paymentData,

              NetTotal,

              // Actual uploader
              UploadUserName: currentUserName,
              UploadUser_id: currentUserId,

              // Sale owner / person the sale is for
              SaleForUser_id: targetUserId,
              SaleForUserName: targetMemberName,

              customer_name: select_category,
            },
          };
        });
      };

      // ------------------------------------------------
      // EXISTING MONTH
      // ------------------------------------------------

      if (existingGroup) {
        const currentTargets = existingGroup.group_member_target || [];

        const alreadySubmitted = currentTargets.some(
          (item) => item.member_id === targetUserId,
        );

        const rows = createSaleRows(existingGroup.id);

        const { error: detailError } = await supabase
          .from("company_sale_group_detail_create_data")
          .insert(rows);

        if (detailError) throw detailError;

        // Save target only once per member
        if (!alreadySubmitted) {
          const updatedTargets = [...currentTargets, memberTargetItem];

          const { error: updateError } = await supabase
            .from("company_sale_group_detail_create")
            .update({
              group_member_target: updatedTargets,
            })
            .eq("id", existingGroup.id);

          if (updateError) throw updateError;
        }
      }

      // ------------------------------------------------
      // NEW MONTH
      // ------------------------------------------------
      else {
        const { data: insertGroup, error: createError } = await supabase
          .from("company_sale_group_detail_create")
          .insert([
            {
              group_id: group.group_id,
              group_month: monthName,
              group_year: endYear,
              group_member_target: [memberTargetItem],
            },
          ])
          .select()
          .single();

        if (createError) throw createError;

        const rows = createSaleRows(insertGroup.id);

        const { error: detailError } = await supabase
          .from("company_sale_group_detail_create_data")
          .insert(rows);

        if (detailError) throw detailError;
      }

      setSuccessMsg("Transaction saved successfully!");

      toast.success(`Sale saved for ${targetMemberName}!`);

      navigate(-1);
    } catch (error) {
      console.error("Save transaction error:", error);

      setErrorMsg(error.message || "Failed to save transaction.");

      toast.error(error.message || "Failed to save transaction.");
    } finally {
      setLoading(false);
    }
  };

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  if (!group?.group_id) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center p-6">
        <div className="text-center">
          <p className="text-red-400 mb-4">Group information is missing.</p>

          <button
            onClick={() => navigate(-1)}
            className="text-yellow-400 hover:underline"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 flex items-center justify-center bg-gray-950">
      <div className="w-full max-w-xl">
        {/* BACK BUTTON */}

        {step > 1 ? (
          <button
            onClick={handleBack}
            className="mb-4 text-yellow-400 hover:underline"
          >
            ← Back
          </button>
        ) : (
          <Link
            to="/company-sale-saving-group/company-sale-list-detail"
            state={group}
            className="mb-4 block text-yellow-400 hover:underline"
          >
            ← Back
          </Link>
        )}

        {/* STEP 1: CUSTOMER */}

        {step === 1 && (
          <div>
            <h1 className="text-lg font-semibold text-transparent bg-clip-text bg-gradient-to-t from-yellow-600 via-yellow-400 to-yellow-200">
              Select Clinic/Hospital/Customer
            </h1>

            <p className="text-sm font-bold text-white mb-4">
              Please Select Choice Clinic/Hospital/Customer
            </p>

            {/* SEARCH */}

            <div className="mb-4">
              <input
                type="text"
                placeholder="Search Customer..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-4 py-3 bg-gray-800 text-white border border-yellow-500 rounded-xl focus:outline-none focus:ring-2 focus:ring-yellow-400"
              />
            </div>

            {/* CUSTOMER GRID */}

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {filteredCustomers.map((cat, index) => (
                <button
                  type="button"
                  key={`${cat.customer_name}-${index}`}
                  onClick={() => handleCategorySelect(cat.customer_name)}
                  className="flex flex-col items-center justify-center text-center p-3 bg-gray-800 hover:bg-yellow-500 hover:text-black text-yellow-100 rounded-2xl shadow-md transition-all group"
                >
                  <div className="w-10 h-10 flex items-center justify-center bg-yellow-400 text-black rounded-full text-xl font-bold mb-2 group-hover:scale-110 transition-transform">
                    {cat.customer_name?.charAt(0).toUpperCase()}
                  </div>

                  <p className="font-semibold text-sm truncate w-full">
                    {cat.customer_name}
                  </p>
                </button>
              ))}

              {/* ADD CUSTOMER */}

              <Link
                to="createNewCustomer"
                state={group || {}}
                className="flex flex-col items-center justify-center text-center p-3 bg-yellow-400 hover:bg-yellow-500 rounded-2xl transition-all"
              >
                <div className="w-10 h-10 flex items-center justify-center bg-gray-800 rounded-full mb-2">
                  <FaCalendarPlus className="text-xl text-yellow-400" />
                </div>

                <p className="font-bold text-sm text-black">Add Customer</p>
              </Link>
            </div>

            {searchTerm && filteredCustomers.length === 0 && (
              <p className="text-red-400 text-center mt-4">
                No customer found.
              </p>
            )}
          </div>
        )}

        {/* STEP 2: TRANSACTION */}

        {step === 2 && (
          <div className="bg-gray-900 p-6 rounded-2xl shadow-lg">
            <h2 className="text-2xl font-bold text-yellow-400 text-center mb-6">
              Add Transaction
            </h2>

            {/* SELECTED CUSTOMER */}

            <div className="text-md font-bold my-2 flex items-center gap-2 text-white">
              <span>Selected Customer:</span>
              <span className="text-yellow-400">{select_category}</span>
            </div>

            {/* SALE OWNER */}

            <div className="my-5">
              <label className="block text-gray-300 font-semibold mb-2">
                Sale Created For
              </label>

              {isGroupCreator ? (
                <select
                  value={selectedSaleUserId}
                  onChange={(e) => setSelectedSaleUserId(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-gray-800 text-white border border-yellow-500 focus:outline-none focus:ring-2 focus:ring-yellow-400"
                >
                  <option value={currentUserId}>Me (Group Creator)</option>

                  {groupMembers.map((member) => (
                    <option key={member.user_id} value={member.user_id}>
                      {member.user_name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={saleForUserName}
                  disabled
                  className="w-full px-4 py-3 rounded-xl bg-gray-700 text-yellow-400 border border-gray-600 cursor-not-allowed"
                />
              )}

              <p className="text-xs text-gray-400 mt-2">
                {isGroupCreator
                  ? "You can create sales for yourself or your group members."
                  : "You can only create sales for your own account."}
              </p>
            </div>

            {/* STATUS */}

            {loading && (
              <p className="text-yellow-300 mb-4 text-center">
                Saving transaction...
              </p>
            )}

            {successMsg && (
              <p className="text-green-400 mb-4 text-center">{successMsg}</p>
            )}

            {errorMsg && (
              <p className="text-red-500 mb-4 text-center">{errorMsg}</p>
            )}

            {/* PRODUCT FORM */}

            <form onSubmit={handleSubmit(saveAllOrders)} className="space-y-4">
              {/* PRODUCT */}

              <div className="flex flex-col">
                <label className="text-gray-300 mb-1 font-medium">
                  Product Name
                </label>

                <select
                  {...register("productName", {
                    required: "Please select a product.",
                  })}
                  defaultValue=""
                  onChange={(e) => {
                    const selectedProduct = products.find(
                      (product) => product.product_name === e.target.value,
                    );

                    setValue("productName", e.target.value);

                    setValue(
                      "price",
                      selectedProduct ? selectedProduct.product_price : "",
                    );
                  }}
                  disabled={productLoading}
                  className="px-4 py-2 rounded-xl bg-gray-800 text-white border border-gray-700 focus:ring-2 focus:ring-yellow-400"
                >
                  <option value="">
                    {productLoading ? "Loading Products..." : "Select Product"}
                  </option>

                  {products.map((product) => (
                    <option key={product.id} value={product.product_name}>
                      {product.product_name}
                    </option>
                  ))}
                </select>

                {errors.productName && (
                  <span className="text-red-400 text-sm mt-1">
                    {errors.productName.message}
                  </span>
                )}
              </div>

              {/* PRICE */}

              <div className="flex flex-col">
                <label className="text-gray-300 mb-1 font-medium">Price</label>

                <input
                  type="number"
                  disabled
                  {...register("price")}
                  className="px-4 py-2 rounded-xl bg-gray-700 text-yellow-300 border border-gray-700 cursor-not-allowed"
                />
              </div>

              {/* QUANTITY */}

              <AuthLableInput
                register={register}
                errors={errors}
                lableText="Quantity"
                inputType="number"
                idLink="quantity"
                Name="quantity"
              />

              {/* MONTHLY TARGET */}

              {!hasSubmittedIncome ? (
                <div className="flex flex-col">
                  <label className="text-gray-300 mb-1 font-medium">
                    Monthly Target
                  </label>

                  <input
                    type="number"
                    min="1"
                    ref={MonthlyTarget}
                    placeholder="Enter monthly target"
                    className="px-4 py-2 rounded-xl bg-gray-700 text-yellow-300 border border-gray-700"
                  />
                </div>
              ) : (
                <p className="text-green-400">
                  Monthly target for {saleForUserName} has already been
                  submitted.
                </p>
              )}

              {/* ADD ORDER */}

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-gradient-to-r from-yellow-400 via-yellow-500 to-yellow-600 text-black font-bold hover:shadow-xl transition-all"
              >
                Add Order
              </button>
            </form>

            {/* ORDER TABLE */}

            <div className="mt-6 overflow-x-auto">
              <table className="w-full border border-gray-700 text-white">
                <thead className="bg-gray-800">
                  <tr>
                    <th className="p-3 border border-gray-700">No</th>
                    <th className="p-3 border border-gray-700">Product</th>
                    <th className="p-3 border border-gray-700">Price</th>
                    <th className="p-3 border border-gray-700">Quantity</th>
                    <th className="p-3 border border-gray-700">Total</th>
                  </tr>
                </thead>

                <tbody>
                  {orders.length > 0 ? (
                    orders.map((order, index) => (
                      <tr
                        key={order.id}
                        className="hover:bg-gray-800 border-t border-gray-700"
                      >
                        <td className="p-3 border border-gray-700">
                          {index + 1}
                        </td>

                        <td className="p-3 border border-gray-700">
                          {order.productName}
                        </td>

                        <td className="p-3 border border-gray-700">
                          {order.price.toLocaleString("en-US")}
                        </td>

                        <td className="p-3 border border-gray-700">
                          {order.quantity}
                        </td>

                        <td className="p-3 border border-gray-700">
                          {order.total.toLocaleString("en-US")}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" className="text-center p-4 text-gray-400">
                        No orders added yet
                      </td>
                    </tr>
                  )}
                </tbody>

                <tfoot>
                  <tr className="bg-gray-800">
                    <td colSpan="4" className="text-right p-3 font-bold">
                      Grand Total
                    </td>

                    <td className="p-3 text-yellow-400 font-bold">
                      {orders
                        .reduce((sum, item) => sum + item.total, 0)
                        .toLocaleString("en-US")}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* PAYMENT METHOD */}

            {orders.length > 0 && (
              <div>
                <div className="flex flex-col sm:flex-row items-end gap-4 mt-4">
                  <div className="flex-1 w-full">
                    <label className="block mb-1 text-sm font-medium text-gray-300">
                      Payment Method
                    </label>

                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-full px-4 py-2 rounded-xl bg-gray-800 text-white border border-gray-700 focus:ring-2 focus:ring-yellow-400"
                    >
                      <option value="">Select Payment Method</option>

                      <option value="cash">Cash</option>
                      <option value="credit">Credit</option>
                    </select>
                  </div>

                  {/* CASH PERCENTAGE */}

                  {paymentMethod === "cash" && (
                    <div className="flex-1 w-full">
                      <label className="block mb-1 text-sm font-medium text-gray-300">
                        Cash Percentage
                      </label>

                      <select
                        ref={cashPercent}
                        defaultValue=""
                        className="w-full px-4 py-2 rounded-xl bg-gray-800 text-white border border-gray-700 focus:ring-2 focus:ring-yellow-400"
                      >
                        <option value="">Select Percentage</option>

                        {Array.from({ length: 100 }, (_, index) => (
                          <option key={index + 1} value={index + 1}>
                            {index + 1}%
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* SAVE ORDER */}

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleUplodeFunction}
                  className="flex items-center justify-center gap-2 mt-4 w-full sm:w-2/5 py-3 rounded-xl bg-gradient-to-r from-yellow-400 via-yellow-500 to-yellow-600 text-black font-bold hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Save Order
                  <IoCloudUpload className="text-lg" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* LOADING OVERLAY */}

      {loading && (
        <div className="fixed inset-0 z-50 bg-black/80 flex justify-center items-center">
          <div className="w-1/2 max-w-sm rounded-xl">
            <LoadingImageComponent
              loadingWeight="w-full"
              loadingHeight="h-full"
              area={true}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default CompanySaleGroupCreate;
