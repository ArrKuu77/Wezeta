import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useLocation, useNavigate } from "react-router-dom";
import { RiArrowGoBackFill } from "react-icons/ri";
import { TbDatabaseEdit } from "react-icons/tb";
import { MdDeleteForever } from "react-icons/md";
import toast from "react-hot-toast";

import AuthLableInput from "../../../components/authComponent/AuthLableInput";
import { supabase } from "../../../../supabaseClient";

const CompanySaleCreateNewProduct = () => {
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm();

  const location = useLocation();
  const group = location.state;
  const nav = useNavigate();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [editProduct, setEditProduct] = useState(null);

  // ===========================
  // Fetch Products
  // ===========================
  const fetchProducts = async () => {
    try {
      setFetchLoading(true);

      const { data, error } = await supabase
        .from("company-products-table")
        .select("*")
        .eq("groud_id", group.group_id)
        .order("created_at", { ascending: true });

      if (error) throw error;

      setProducts(data || []);
    } catch (error) {
      toast.error("Failed to fetch products");
      console.log(error.message);
    } finally {
      setFetchLoading(false);
    }
  };

  // ===========================
  // Realtime
  // ===========================
  useEffect(() => {
    fetchProducts();

    const channel = supabase
      .channel("company-products-table")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "company-products-table",
          filter: `groud_id=eq.${group.group_id}`,
        },
        () => {
          fetchProducts();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // ===========================
  // Save / Update Product
  // ===========================
  const onSubmit = async (formData) => {
    try {
      setLoading(true);

      if (editProduct) {
        const { error } = await supabase
          .from("company-products-table")
          .update({
            product_name: formData.ProductName,
            product_price: Number(formData.price),
          })
          .eq("id", editProduct.id);

        if (error) throw error;

        toast.success("Product updated successfully");
      } else {
        const { error } = await supabase.from("company-products-table").insert([
          {
            product_name: formData.ProductName,
            product_price: Number(formData.price),
            groud_id: group.group_id,
          },
        ]);

        if (error) throw error;

        toast.success("Product added successfully");
      }

      setEditProduct(null);
      reset();
      fetchProducts();
    } catch (error) {
      toast.error(error.message);
      console.log(error.message);
    } finally {
      setLoading(false);
    }
  };

  // ===========================
  // Edit Product
  // ===========================
  const handleEdit = (item) => {
    setEditProduct(item);

    setValue("ProductName", item.product_name);
    setValue("price", item.product_price);
  };

  // ===========================
  // Cancel Edit
  // ===========================
  const cancelEdit = () => {
    setEditProduct(null);
    reset();
  };

  // ===========================
  // Delete Product
  // ===========================
  const handleDelete = async (item) => {
    const confirmDelete = window.confirm(`Delete "${item.product_name}" ?`);

    if (!confirmDelete) return;

    try {
      const { error } = await supabase
        .from("company-products-table")
        .delete()
        .eq("id", item.id);

      if (error) throw error;

      toast.success("Deleted successfully");

      setProducts((prev) => prev.filter((p) => p.id !== item.id));
    } catch (error) {
      toast.error(error.message);
    }
  };

  return (
    <div className="bg-gray-900 p-6 rounded-2xl shadow-lg m-4">
      <h1 className="text-center text-2xl font-bold text-yellow-400 mb-6">
        {editProduct ? "Edit Product" : "Add New Product"}
      </h1>

      <button
        onClick={() => nav(-1)}
        className="flex items-center gap-2 px-4 py-2 bg-amber-700 rounded-lg text-white mb-6"
      >
        <RiArrowGoBackFill />
      </button>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <AuthLableInput
          register={register}
          errors={errors}
          lableText="Product Name"
          inputType="text"
          idLink="ProductName"
          Name="ProductName"
          isSubmitting={editProduct}
        />

        <AuthLableInput
          register={register}
          errors={errors}
          lableText="Product Price"
          inputType="number"
          idLink="price"
          Name="price"
        />

        <button
          type="submit"
          disabled={loading}
          className={`w-full py-3 rounded-xl bg-gradient-to-r from-yellow-400 via-yellow-500 to-yellow-600 text-black font-bold transition ${
            loading ? "opacity-50 cursor-not-allowed" : "hover:scale-105"
          }`}
        >
          {loading
            ? editProduct
              ? "Updating..."
              : "Saving..."
            : editProduct
              ? "Update Product"
              : "Save New Product"}
        </button>

        {editProduct && (
          <button
            type="button"
            onClick={cancelEdit}
            className="w-full py-3 rounded-xl bg-gray-700 text-white hover:bg-gray-600"
          >
            Cancel Edit
          </button>
        )}
      </form>

      <div className="mt-10">
        <h2 className="text-xl font-bold text-yellow-400 mb-4">Product List</h2>

        {fetchLoading ? (
          <div className="text-center text-yellow-300 py-6">
            Loading Products...
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-gray-700">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-800 text-yellow-400">
                  <th className="p-3 text-left">No</th>
                  <th className="p-3 text-left">Product Name</th>
                  <th className="p-3 text-left">Price</th>
                  <th className="p-3 text-center">Actions</th>
                </tr>
              </thead>

              <tbody>
                {products.length > 0 ? (
                  products.map((item, index) => (
                    <tr
                      key={item.id}
                      className="border-t border-gray-700 hover:bg-gray-800"
                    >
                      <td className="p-3">{index + 1}</td>

                      <td className="p-3">{item.product_name}</td>

                      <td className="p-3">
                        {Number(item.product_price).toLocaleString()}
                      </td>

                      <td className="p-3">
                        <div className="flex justify-center gap-5">
                          <button
                            type="button"
                            onClick={() => handleEdit(item)}
                            className="text-blue-400 text-xl hover:text-blue-300"
                          >
                            <TbDatabaseEdit />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            className="text-red-400 text-xl hover:text-red-300"
                          >
                            <MdDeleteForever />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="text-center text-gray-400 p-6">
                      No Products Found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default CompanySaleCreateNewProduct;
