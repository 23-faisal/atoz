import React, { Suspense } from "react";
import Header from "../Common/Header";
import Footer from "../Common/Footer";
import ErrorBoundary from "../Common/ErrorBoundary";
import Loader from "../Common/Loader";
import { Outlet, useLocation } from "react-router-dom";

const UserLayout = () => {
  const { pathname } = useLocation();

  return (
    <div className=" flex flex-col min-h-screen  ">
      {/* Header */}
      <Header />

      {/* Main content */}
      <main className="">
        <ErrorBoundary resetKey={pathname}>
          <Suspense fallback={<Loader className="min-h-[60vh]" />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
};

export default UserLayout;
