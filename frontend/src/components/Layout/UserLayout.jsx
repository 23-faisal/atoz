import React, { Suspense } from "react";
import Header from "../Common/Header";
import Footer from "../Common/Footer";
import ErrorBoundary from "../Common/ErrorBoundary";
import Loader from "../Common/Loader";
import SkipLink from "../Common/SkipLink";
import { Outlet, useLocation } from "react-router-dom";

const UserLayout = () => {
  const { pathname } = useLocation();

  return (
    <div className=" flex flex-col min-h-screen  ">
      <SkipLink />

      {/* Header */}
      <Header />

      {/* Main content */}
      <main id="main-content" tabIndex={-1} className="">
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
