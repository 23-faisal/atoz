import React, { Suspense } from "react";
import Header from "../Common/Header";
import Footer from "../Common/Footer";
import Loader from "../Common/Loader";
import { Outlet } from "react-router-dom";

const UserLayout = () => {
  return (
    <div className=" flex flex-col min-h-screen  ">
      {/* Header */}
      <Header />

      {/* Main content */}
      <main className="">
        <Suspense fallback={<Loader className="min-h-[60vh]" />}>
          <Outlet />
        </Suspense>
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
};

export default UserLayout;
