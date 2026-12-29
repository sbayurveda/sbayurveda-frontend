import ReviewList from "../reviews/ReviewList";

// The shop's latest real reviews. With none to show, the section is left out.
export default function Testimonials() {
  return (
    <section className="bg-white border-t border-gray-100 py-10">
      <div className="container-px max-w-7xl mx-auto">
        <h2 className="text-xl sm:text-2xl font-bold text-gray-800 mb-1">What Our Customers Say</h2>
        <p className="text-sm text-gray-500 mb-6">Latest reviews from our customers</p>
        <ReviewList perPage={6} showProduct columns="sm:grid-cols-2 lg:grid-cols-3" emptyText="No reviews yet." />
      </div>
    </section>
  );
}
