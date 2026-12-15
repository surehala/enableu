import Link from "next/link";
export const metadata = { title: "Staff only" };
export default function NoAccess() {
  return (
    <>
      <h1 className="text-3xl font-bold">This area is for coordinators</h1>
      <p className="mt-3">Your account doesn&apos;t have coordinator access. If you think it should, ask the EnableU admin.</p>
      <p className="mt-4"><Link className="font-semibold text-primary underline underline-offset-4" href="/en/account">Back to your account</Link></p>
    </>
  );
}
