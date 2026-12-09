import { Header } from "./Header";

export const Layout = ({ children }) => (
  <div className="min-w-full">
    <Header />
    <main>{children}</main>
  </div>
);
