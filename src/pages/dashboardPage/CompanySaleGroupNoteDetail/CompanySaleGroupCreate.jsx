import React, { useState, useEffect, useRef } from "react";
import { IoFastFood, IoShirt, IoHome } from "react-icons/io5";
import { FaBusAlt } from "react-icons/fa";
import { GiPoloShirt } from "react-icons/gi";
import { PiPants, PiPantsFill, PiPhoneCallFill } from "react-icons/pi";
import { MdShoppingCart } from "react-icons/md";
import { TiWiFi } from "react-icons/ti";
import { useForm } from "react-hook-form";
import AuthLableInput from "../../../components/authComponent/AuthLableInput";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../../components/authComponent/context/AuthContext";
import { supabase } from "../../../../supabaseClient";
import { FaBowlFood } from "react-icons/fa6";
import { GiHealthNormal } from "react-icons/gi";
import { MdDirectionsCar } from "react-icons/md";
import { IoIosBeer } from "react-icons/io";
import { FcDonate } from "react-icons/fc";
import { TbCategoryPlus } from "react-icons/tb";
import { FaCalendarPlus } from "react-icons/fa";

import Loading from "daisyui/components/loading";
import LoadingImageComponent from "../../../components/lottiesComponent/LoadingImage.component";
import { IoCloudUpload } from "react-icons/io5";
import toast from "react-hot-toast";

const CompanySaleGroupCreate = () => {
  const [customer, setcustomer] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [products, setProducts] = useState([]);

  const [productLoading, setProductLoading] = useState(true);
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm();
  const [orders, setOrders] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState("");
  const cashPercent = useRef(null);
  const saveAllOrders = (data) => {
    const now = new Date();

    const newOrder = {
      id: Date.now(),
      productName: data.productName,
      price: Number(data.price),
      quantity: Number(data.quantity),
      total: Number(data.price) * Number(data.quantity),

      // Date save
      createDate: now.toLocaleDateString(),
    };

    setOrders((prevOrders) => {
      const existingProduct = prevOrders.find(
        (item) => item.productName === newOrder.productName,
      );

      if (existingProduct) {
        return prevOrders.map((item) =>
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

      return [...prevOrders, newOrder];
    });
    // console.log(newOrder);

    reset();
  };

  // const price = watch("price");
  // const quantity = watch("quantity");

  // const total = (Number(price) || 0) * (Number(quantity) || 0);

  const [step, setStep] = useState(1);
  const [hasSubmittedIncome, setHasSubmittedIncome] = useState(false);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const nav = useNavigate();
  const location = useLocation();
  const group = location.state;
  const { session } = useAuth();
  const [select_category, setSelect_category] = useState("");
  const now = new Date();
  const monthName = now.toLocaleString("default", { month: "long" });
  const endYear = new Date().getFullYear();
  const MonthlyTarget = useRef();

  useEffect(() => {
    const checkIncomeSubmitted = async () => {
      const { data: existingGroup } = await supabase
        .from("company_sale_group_detail_create")
        .select("group_member_target")
        .eq("group_id", group.group_id)
        .eq("group_month", monthName)
        .eq("group_year", endYear)
        .single();

      const alreadySubmitted = existingGroup?.group_member_target?.some(
        (item) => item.member_id === session.user.id,
      );
      // console.log(
      //   "alreadySubmitted",
      //   alreadySubmitted,
      //   existingGroup,
      //   session.user.id,
      // );
      setHasSubmittedIncome(alreadySubmitted);
    };
    // console.log(hasSubmittedIncome);

    const checkCategoris = async () => {
      setLoading(true);
      const { data: groupcustomer } = await supabase
        .from("company-sale-create-new-customer")
        .select("customer_name")
        .eq("group_id", group.group_id);
      // console.log(groupcustomer, group.group_id);

      if (groupcustomer) {
        setcustomer(groupcustomer);
      }
      setLoading(false);

      // console.log("alreadySubmitted", alreadySubmitted);
    };
    checkCategoris();
    const fetchProducts = async () => {
      try {
        setProductLoading(true);

        const { data, error } = await supabase
          .from("company-products-table")
          .select("*")
          .eq("groud_id", group.group_id);

        if (error) throw error;

        setProducts(data || []);
        // console.log(products);
      } catch (error) {
        console.error(error);
      } finally {
        setProductLoading(false);
      }
    };

    fetchProducts();
    checkIncomeSubmitted();
    const channel = supabase
      .channel("company-sale-create-new-customer_realtime")
      .on(
        "postgres_changes",
        {
          event: "*", // "INSERT", "UPDATE", "DELETE"
          schema: "public",
          table: "company-sale-create-new-customer",
          filter: `group_id=eq.${group.group_id}`,
        },
        (payload) => {
          // console.log("Realtime category change:", payload);
          checkCategoris(); // Refresh on change
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel); // Clean up on unmount
    };
  }, [group.group_id, session.user.id]);

  const filteredCustomers = customer.filter((cat) =>
    cat.customer_name.toLowerCase().includes(searchTerm.toLowerCase()),
  );
  const handleCategorySelect = (label) => {
    setValue("category", label);
    setStep(2);
    setSelect_category(label);
  };

  const handleBack = () => {
    if (step > 0) setStep(step - 1);
  };
  // ✅ Utility to get previous month name
  // const getPreviousMonthName = () => {
  //   const now = new Date();
  //   const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  //   return prevDate.toLocaleString("default", { month: "long" });
  // };

  // ✅ Utility to get previous saving money
  // const getPreviousSaving = async (group_id) => {
  //   const prevMonthName = getPreviousMonthName();

  //   const { data, error } = await supabase
  //     .from("saving-money-for-month")
  //     .select("group_saving")
  //     .eq("group_id", group_id)
  //     .eq("group_month", prevMonthName)
  //     .eq("group_year", endYear)

  //     .single();

  //   if (error) {
  //     console.warn("Previous saving fetch error:", error.message);
  //     return 0;
  //   }

  //   return data?.group_saving || 0;
  // };

  const handleUplodeFunction = async () => {
    setErrorMsg("");
    setSuccessMsg("");
    // setLoading(true);

    if (!hasSubmittedIncome) {
      if (
        !MonthlyTarget.current?.value ||
        Number(MonthlyTarget.current.value) <= 0
      ) {
        setErrorMsg("❌ Please enter a monthly target.");
        toast("❌ Please enter a monthly target.");
        setLoading(false);
        return;
      }
    }
    if (
      paymentMethod === "" ||
      cashPercent.current?.value == ""
      // cashPercent.current?.value > 0
    ) {
      setErrorMsg(
        "❌ Please select a payment method or enter a cash percentage.",
      );
      toast("❌ Please select a payment method or enter a cash percentage.");
      setLoading(false);
      return;
    }

    try {
      const memberTargetItem = {
        member_id: session.user.id,
        member_name: session.user.user_metadata.full_name,
        member_target: hasSubmittedIncome
          ? null
          : Number(MonthlyTarget.current?.value || 0),
      };

      // Payment data
      const paymentData = {
        paymentMethod,
        cashPercent:
          paymentMethod === "cash"
            ? Number(cashPercent.current?.value || 0)
            : 0,
      };

      // Find current month group
      const { data: existingGroup, error: findError } = await supabase
        .from("company_sale_group_detail_create")
        .select("*")
        .eq("group_id", group.group_id)
        .eq("group_month", monthName)
        .eq("group_year", endYear)
        .maybeSingle();

      if (findError) throw findError;

      // ==========================
      // Existing Month
      // ==========================
      if (existingGroup) {
        const rows = orders.map((item) => {
          const subtotal = item.price * item.quantity;

          const NetTotal =
            paymentData.paymentMethod === "cash"
              ? subtotal - (subtotal * paymentData.cashPercent) / 100
              : subtotal;

          return {
            group_detail_create_id: existingGroup.id,
            group_detail_create_data_list: {
              ...item,
              ...paymentData,
              NetTotal, // updated total after cashPercent
              UploadUserName: session.user.user_metadata.full_name,
              UploadUser_id: session.user.id,
              customer_name: select_category,
            },
          };
        });

        const { error: detailError } = await supabase
          .from("company_sale_group_detail_create_data")
          .insert(rows);

        if (detailError) throw detailError;

        if (!hasSubmittedIncome) {
          const updatedTargets = [
            ...(existingGroup.group_member_target || []),
            memberTargetItem,
          ];

          const { error: updateError } = await supabase
            .from("company_sale_group_detail_create")
            .update({
              group_member_target: updatedTargets,
            })
            .eq("id", existingGroup.id);

          if (updateError) throw updateError;
        }
      }

      // ==========================
      // New Month
      // ==========================
      else {
        const { data: insertGroup, error: createError } = await supabase
          .from("company_sale_group_detail_create")
          .insert([
            {
              group_id: group.group_id,
              group_month: monthName,
              group_year: endYear,
              group_member_target: hasSubmittedIncome ? [] : [memberTargetItem],
            },
          ])
          .select()
          .single();

        if (createError) throw createError;

        const rows = orders.map((item) => {
          const subtotal = item.price * item.quantity;

          const NetTotal =
            paymentData.paymentMethod === "cash"
              ? subtotal - (subtotal * paymentData.cashPercent) / 100
              : subtotal;

          return {
            group_detail_create_id: insertGroup.id,
            group_detail_create_data_list: {
              ...item,
              ...paymentData,
              NetTotal, // updated total after cashPercent
              UploadUserName: session.user.user_metadata.full_name,
              UploadUser_id: session.user.id,
              customer_name: select_category,
            },
          };
        });

        const { error: detailError } = await supabase
          .from("company_sale_group_detail_create_data")
          .insert(rows);

        if (detailError) throw detailError;
      }

      setSuccessMsg("✅ Transaction saved successfully!");
      nav(-1);
    } catch (error) {
      console.error(error);
      setErrorMsg(error.message || "❌ Failed to save transaction.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4  flex items-center justify-center bg-gray-950">
      <div className="w-full  max-w-xl">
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

        {step === 1 && (
          <div>
            <h1 className="text-lg font-semibold text-transparent bg-clip-text bg-gradient-to-t from-yellow-600 via-yellow-400 to-yellow-200">
              Select Clinic/Hospital/Customer
            </h1>

            <p className="text-sm font-bold text-white mb-4">
              Please Select Choice Clinic/Hospital/Customer
            </p>

            {/* Search Box */}
            <div className="mb-4 relative">
              <input
                type="text"
                placeholder="🔍 Search Customer..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-4 py-3 bg-gray-800 text-white border border-yellow-500 rounded-xl focus:outline-none focus:ring-2 focus:ring-yellow-400"
              />

              {/* Autocomplete Suggestions */}
              {/* {searchTerm && filteredCustomers.length > 0 && (
                <div className="absolute z-20 w-full mt-1 bg-gray-800 border border-yellow-500 rounded-xl shadow-lg max-h-60 overflow-y-auto">
                  {filteredCustomers.slice(0, 10).map((cat, idx) => (
                    <div
                      key={idx}
                      onClick={() => {
                        handleCategorySelect(cat.customer_name);
                        setSearchTerm("");
                      }}
                      className="px-4 py-3 text-white hover:bg-yellow-500 hover:text-black cursor-pointer transition"
                    >
                      {cat.customer_name}
                    </div>
                  ))}
                </div>
              )} */}
            </div>

            {/* Customer Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {filteredCustomers.map((cat, idx) => (
                <div
                  key={idx}
                  onClick={() => handleCategorySelect(cat.customer_name)}
                  className="flex flex-col items-center justify-center text-center p-2 bg-gray-800 hover:bg-yellow-500 hover:text-black text-yellow-100 rounded-2xl shadow-md hover:shadow-yellow-500/50 transition-all duration-300 cursor-pointer group"
                >
                  <div className="w-10 h-10 flex items-center justify-center bg-yellow-400 text-black rounded-full text-xl font-bold mb-2 group-hover:scale-110 transition-transform duration-200">
                    {cat.customer_name.charAt(0).toUpperCase()}
                  </div>

                  <p className="font-semibold text-sm truncate w-full">
                    {cat.customer_name}
                  </p>
                </div>
              ))}

              {/* Add Customer Button */}
              <Link to="createNewCustomer" state={group || {}}>
                <div className="flex flex-col items-center justify-center text-center p-2 bg-yellow-400 hover:bg-yellow-500 hover:text-black rounded-2xl shadow-md hover:shadow-yellow-500/50 transition-all duration-300 cursor-pointer group">
                  <div className="w-10 h-10 flex items-center justify-center bg-gray-800 rounded-full text-xl font-bold mb-2 group-hover:scale-110 transition-transform duration-200">
                    <FaCalendarPlus className="text-xl text-yellow-400" />
                  </div>

                  <p className="font-bold text-sm text-black">Add Customer</p>
                </div>
              </Link>
            </div>

            {/* No Results */}
            {searchTerm && filteredCustomers.length === 0 && (
              <p className="text-red-400 text-center mt-4">
                No customer found.
              </p>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="bg-gray-900 p-6  rounded-2xl shadow-lg">
            <h2 className="text-2xl font-bold text-yellow-400 text-center mb-6">
              Add Transaction
            </h2>
            <div className=" text-md font-bold  my-2 flex items-center gap-2">
              <span>Selected Customer</span>
              <span>{<h2>{select_category}</h2>}</span>
            </div>

            {loading && (
              <p className="text-yellow-300 mb-4 text-center">
                <span className="animate-spin size-5 "> ⏳ </span>
                <span> Saving transaction...</span>
              </p>
            )}
            {successMsg && (
              <p className="text-green-400 mb-4 text-center">{successMsg}</p>
            )}
            {errorMsg && (
              <p className="text-red-500 mb-4 text-center">{errorMsg}</p>
            )}

            <form
              // onSubmit={handleSubmit(handleUplodeFunction)}
              className="space-y-4"
            >
              <div className="flex flex-col">
                <div className="flex flex-col gap-4">
                  {/* Product */}
                  <div className="flex flex-col">
                    <label className="text-gray-300 mb-1 font-medium">
                      Product Name
                    </label>

                    <select
                      {...register("productName", { required: true })}
                      defaultValue=""
                      onChange={(e) => {
                        const selectedProduct = products.find(
                          (product) => product.product_name === e.target.value,
                        );

                        if (selectedProduct) {
                          setValue("price", selectedProduct.product_price);
                        } else {
                          setValue("price", "");
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-gray-800 text-white border border-gray-700 focus:ring-2 focus:ring-yellow-400"
                    >
                      <option value="">Select Product</option>

                      {products?.map((product) => (
                        <option key={product.id} value={product.product_name}>
                          {product.product_name}
                        </option>
                      ))}
                    </select>

                    {errors.productName && (
                      <span className="text-red-400 text-sm mt-1">
                        Please select a product.
                      </span>
                    )}
                  </div>

                  {/* Price */}
                  <div className="flex flex-col">
                    <label className="text-gray-300 mb-1 font-medium">
                      Price
                    </label>

                    <input
                      type="number"
                      disabled
                      {...register("price")}
                      className="px-4 py-2 rounded-xl bg-gray-700 text-yellow-300 border border-gray-700 cursor-not-allowed"
                    />
                  </div>
                </div>
                <AuthLableInput
                  register={register}
                  errors={errors}
                  lableText="Quantity"
                  inputType="number"
                  idLink="quantity"
                  Name="quantity"
                />
              </div>

              {!hasSubmittedIncome ? (
                <div className="flex flex-col">
                  <label className="text-gray-300 mb-1 font-medium">
                    Monthly Target
                  </label>

                  <input
                    type="number"
                    ref={MonthlyTarget}
                    className="px-4 py-2 rounded-xl bg-gray-700 text-yellow-300 border border-gray-700 "
                  />
                </div>
              ) : (
                <p className="text-green-400">
                  ✅ Income for this month already submitted.
                </p>
              )}
              <button
                type="button"
                onClick={handleSubmit(saveAllOrders)}
                className=" w-full py-3 rounded-xl bg-gradient-to-r from-yellow-400 via-yellow-500 to-yellow-600 text-black font-bold hover:scale-105 hover:shadow-xl transition-all"
              >
                Add Order
              </button>
            </form>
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
                          {order.price}
                        </td>
                        <td className="p-3 border border-gray-700">
                          {order.quantity}
                        </td>
                        <td className="p-3 border border-gray-700">
                          {order.total}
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
                      {orders.reduce((sum, item) => sum + item.total, 0)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {orders.length > 0 && (
              <div>
                <div className="flex items-end gap-4 mt-2">
                  {/* Payment Method */}
                  <div className="flex-1">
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

                  {/* Cash Percentage */}
                  {paymentMethod === "cash" && (
                    <select
                      ref={cashPercent}
                      defaultValue=""
                      className="w-full px-4 py-2 rounded-xl bg-gray-800 text-white border border-gray-700 focus:ring-2 focus:ring-yellow-400"
                    >
                      <option value="">Select Percentage</option>

                      {Array.from({ length: 100 }, (_, i) => (
                        <option key={i + 1} value={i + 1}>
                          {i + 1}%
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleUplodeFunction}
                  className=" flex items-center justify-center gap-2 my-3 w-2/5 py-3 rounded-xl bg-gradient-to-r from-yellow-400 via-yellow-500 to-yellow-600 text-black font-bold hover:scale-105 hover:shadow-xl transition-all"
                >
                  Save Order
                  <IoCloudUpload className=" text-lg" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      {loading && (
        <div className=" absolute top-0 right-0 w-full h-full bg-black/80 flex justify-center items-center   ">
          <div className="  w-1/2   rounded-xl">
            <LoadingImageComponent
              loadingWeight={"w-full"}
              loadingHeight={"h-full"}
              area={true}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default CompanySaleGroupCreate;
