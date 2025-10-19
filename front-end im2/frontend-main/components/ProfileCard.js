'use client';

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import axios from "axios";
import { UserCircle } from "lucide-react";
import Swal from "sweetalert2";

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL;

export default function ProfileCard() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({ username: "", email: "" });

  useEffect(() => {
    if (status === "loading") return;

    const token = session?.backendToken || localStorage.getItem("backendToken");
    // if (!token) {
    //   router.push("/");
    //   return;
    // }

    const fetchUser = async () => {
      try {
        const res = await axios.get(`${BACKEND_URL}/profile`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUser(res.data.user);
        setFormData({
          username: res.data.user.username,
          email: res.data.user.email || "",
        });
      } catch (err) {
        console.error("Profile fetch failed:", err.response?.data || err.message);
        setError("Unauthorized. Please log in again.");
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, [session, status, router]);

  const token = session?.backendToken || localStorage.getItem("backendToken");

  const handleUpdate = async () => {
    try {
      await axios.put(`${BACKEND_URL}/update-profile`, formData, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setUser({ ...user, ...formData });
      setIsModalOpen(false);
      Swal.fire("Updated!", "Profile updated successfully.", "success");
    } catch (err) {
      Swal.fire("Error!", "Failed to update profile.", "error");
    }
  };

  const handleDelete = async () => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "This will permanently delete your account!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#e3342f",
      cancelButtonColor: "#6c757d",
      confirmButtonText: "Yes, delete it!",
    });

    if (result.isConfirmed) {
      try {
        await axios.delete(`${BACKEND_URL}/delete-account`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        Swal.fire("Deleted!", "Your account has been deleted.", "success");
        localStorage.removeItem("backendToken");
        signOut({ callbackUrl: "/" });
      } catch (err) {
        Swal.fire(
          "Error!",
          err.response?.data?.error || "Failed to delete account.",
          "error"
        );
      }
    }
  };

  if (status === "loading" || loading) return <p className="text-center mt-10">Loading profile...</p>;
  if (error) return <p className="text-center mt-10 text-red-500">{error}</p>;

  return (
    <div className="flex justify-center items-center min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 px-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg p-8">
        {/* Avatar */}
        <div className="flex justify-center mb-4">
          <div className="w-24 h-24 rounded-full bg-indigo-100 flex items-center justify-center shadow">
            <UserCircle className="w-20 h-20 text-indigo-600" />
          </div>
        </div>

        {/* Name & Email */}
        <h2 className="text-xl font-semibold text-center text-gray-800">{user.username}</h2>
        <p className="text-center text-gray-500 mb-6">{user.email || "No email provided"}</p>

        {/* Info section */}
        <div className="bg-gray-50 rounded-lg p-4 space-y-2 mb-6">
          <p className="flex justify-between text-sm text-gray-700"><span className="font-medium">User ID:</span> {user.id}</p>
          <p className="flex justify-between text-sm text-gray-700"><span className="font-medium">Joined:</span> {new Date(user.created_at).toLocaleDateString()}</p>
        </div>

        {/* Buttons */}
        <div className="space-y-3">
          <button onClick={() => setIsModalOpen(true)} className="w-full bg-indigo-600 text-white p-2 rounded-lg hover:bg-indigo-700 transition">Edit Profile</button>
          <button onClick={handleDelete} className="w-full bg-red-600 text-white p-2 rounded-lg hover:bg-red-700 transition">Delete Account</button>
          <button onClick={() => { localStorage.removeItem("backendToken"); signOut({ callbackUrl: "/" }); }} className="w-full bg-gray-500 text-white p-2 rounded-lg hover:bg-gray-600 transition">Logout</button>
        </div>
      </div>

      {/* Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-40 z-50">
          <div className="bg-white w-full max-w-md rounded-lg shadow-lg p-6 relative">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Edit Profile</h3>
            <label className="block mb-2 text-sm font-medium text-gray-700">Username</label>
            <input type="text" value={formData.username} onChange={(e) => setFormData({ ...formData, username: e.target.value })} className="w-full border rounded px-3 py-2 mb-4 focus:outline-none focus:ring-2 focus:ring-indigo-500"/>
            <label className="block mb-2 text-sm font-medium text-gray-700">Email</label>
            <input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} className="w-full border rounded px-3 py-2 mb-4 focus:outline-none focus:ring-2 focus:ring-indigo-500"/>
            <div className="flex justify-end gap-3">
              <button onClick={() => setIsModalOpen(false)} className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400">Cancel</button>
              <button onClick={handleUpdate} className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
