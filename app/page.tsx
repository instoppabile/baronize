import Experience from '../components/Experience';
export const dynamic='force-dynamic';
export default function Page() {
  return (
    <>
      <div className="account-nav"><span>YouTube Visualizer</span><a href="/login">Accedi</a></div>
      <Experience />
    </>
  );
}
