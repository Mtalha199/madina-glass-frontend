import SignInForm from "@/components/auth/SignInForm";
import RedirectIfAuthenticated from "@/components/auth/RedirectIfAuthenticated";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign In | Madina Glass & Chawla Aluminium",
  description: "Sign in to the Madina Glass & Chawla Aluminium portal",
};

export default function SignIn() {
  return (
    <RedirectIfAuthenticated>
      <SignInForm />
    </RedirectIfAuthenticated>
  );
}
