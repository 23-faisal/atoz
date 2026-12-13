import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

const NotFoundPage = () => (
  <section className="container mx-auto px-4 py-24 text-center">
    <p className="text-5xl font-bold mb-4">404</p>
    <h1 className="text-2xl font-semibold mb-2">Page not found</h1>
    <p className="text-slate-600 mb-6">
      The page you are looking for does not exist or has moved.
    </p>

    <div className="flex flex-wrap items-center justify-center gap-3">
      <Button asChild>
        <Link to="/">Back to home</Link>
      </Button>
      <Button variant="outline" asChild>
        <Link to="/collections/all">Browse products</Link>
      </Button>
    </div>
  </section>
);

export default NotFoundPage;
