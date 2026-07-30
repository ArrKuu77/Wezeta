import React, { useState } from "react";
import { useForm } from "react-hook-form";
import AuthLableInput from "../../../components/authComponent/AuthLableInput";
import { supabase } from "../../../../supabaseClient";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { RiArrowGoBackFill } from "react-icons/ri";

const CompanySaleCreateNewCustomer = () => {
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm();
  const group = useLocation().state;
  const nav = useNavigate();
  const [loading, setLoading] = useState(false);
  const handleUplodeFunction = async (data) => {
    console.log(data);
    setLoading(true);
    const { data: Categories, error } = await supabase
      .from("company-sale-create-new-customer")
      .insert([{ customer_name: data.CustomerName, group_id: group.group_id }]);
    if (error) {
      setLoading(false);
      toast.error("error:" + error);
    } else {
      setLoading(false);
      nav(-1);
      toast.success("NewCustomer save successful");
    }
  };
  return (
    <div className="bg-gray-900 p-6 rounded-2xl shadow-lg m-4">
      <div>
        <button
          onClick={() => nav(-1)}
          className=" flex gap-1 items-center md:px-2 px-1 py-1 md:text-md text-xl bg-amber-700 cursor-pointer border border-gray-600 text-white rounded-lg my-2"
        >
          <RiArrowGoBackFill />
        </button>
      </div>
      <form onSubmit={handleSubmit(handleUplodeFunction)} className="space-y-4">
        <AuthLableInput
          register={register}
          errors={errors}
          lableText="Customer Name"
          inputType="text"
          idLink="CustomerName"
          Name="CustomerName"
        />

        {loading ? (
          <button
            disabled={loading}
            type="button"
            className={` ${
              loading ? " opacity-30" : "opacity-100"
            } w-full py-3 rounded-xl bg-gradient-to-r from-yellow-400 via-yellow-500 to-yellow-600 text-black font-bold hover:scale-105 hover:shadow-xl transition-all`}
          >
            Saving...
          </button>
        ) : (
          <button
            type="submit"
            className=" w-full py-3 rounded-xl bg-gradient-to-r from-yellow-400 via-yellow-500 to-yellow-600 text-black font-bold hover:scale-105 hover:shadow-xl transition-all"
          >
            Save Customer
          </button>
        )}
      </form>
    </div>
  );
};

export default CompanySaleCreateNewCustomer;
