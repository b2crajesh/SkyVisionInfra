import { useEffect, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import Card from "../../components/ui/Card";
import { memberNavItems } from "./memberNav";
import { api } from "../../lib/api";
import type { MemberNetworkNode } from "../../lib/types";

interface MemberNetwork {
  sponsorChain: MemberNetworkNode[];
  member: MemberNetworkNode;
}

function NetworkNodeCard({
  node,
  isCurrent = false,
}: {
  node: MemberNetworkNode;
  isCurrent?: boolean;
}) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const initials = node.name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  useEffect(() => {
    setPhotoFailed(false);
  }, [node.profilePhotoUrl]);

  return (
    <div
      title={`${node.name} (${node.memberCode}) - ${node.rank}`}
      className={`group relative flex h-36 w-36 shrink-0 flex-col items-center justify-center gap-1 rounded-full border-2 bg-white p-3 text-center shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card ${
        isCurrent ? "border-gold bg-gold/5 ring-2 ring-gold/20" : "border-slate-200"
      }`}
    >
      {isCurrent && (
        <span className="absolute right-5 top-4 rounded-full bg-gold px-2 py-0.5 text-[9px] font-bold text-white">
          YOU
        </span>
      )}
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-[10px] font-bold ${
          isCurrent ? "bg-gold text-white" : "bg-navy/10 text-navy"
        }`}
      >
        {node.profilePhotoUrl && !photoFailed ? (
          <img
            src={node.profilePhotoUrl}
            alt={`${node.name} profile`}
            className="h-full w-full object-cover"
            onError={() => setPhotoFailed(true)}
          />
        ) : (
          initials
        )}
      </div>
      <p className="line-clamp-2 w-full text-xs font-semibold leading-tight text-navy">{node.name}</p>
      <p className="max-w-full truncate text-[10px] leading-none text-charcoal/60">{node.memberCode}</p>
      <p className="line-clamp-2 w-full text-[10px] font-medium leading-tight text-charcoal/80">{node.rank}</p>
    </div>
  );
}

function NetworkBranch({
  node,
  isCurrent = false,
}: {
  node: MemberNetworkNode;
  isCurrent?: boolean;
}) {
  const [childrenExpanded, setChildrenExpanded] = useState(false);

  return (
    <div className="flex w-full flex-col items-center xl:w-auto">
      <NetworkNodeCard node={node} isCurrent={isCurrent} />
      {node.sponsoredMembers.length > 0 && (
        <>
          <button
            type="button"
            aria-expanded={childrenExpanded}
            aria-controls={`network-children-${node.id}`}
            aria-label={`${childrenExpanded ? "Collapse" : "Expand"} ${node.sponsoredMembers.length} associates sponsored by ${node.name}`}
            onClick={() => setChildrenExpanded((expanded) => !expanded)}
            className="relative z-10 my-1 inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-navy shadow-soft transition-colors hover:border-gold hover:text-gold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            <span aria-hidden="true">{childrenExpanded ? "-" : "+"}</span>
            {childrenExpanded ? "Collapse" : "Expand"} {node.sponsoredMembers.length}
          </button>
          <div
            className={`flex w-full flex-col items-center xl:w-auto ${
              childrenExpanded ? "" : "hidden"
            }`}
          >
            <div className="hidden h-7 w-px bg-slate-300 xl:block" />
            <ul
              id={`network-children-${node.id}`}
              className="relative mt-4 flex w-full flex-col gap-3 border-l border-slate-300 pl-4 xl:mt-0 xl:w-auto xl:flex-row xl:items-start xl:justify-center xl:gap-6 xl:border-l-0 xl:pl-0 xl:before:absolute xl:before:left-[4.5rem] xl:before:right-[4.5rem] xl:before:top-0 xl:before:h-px xl:before:bg-slate-300"
            >
              {node.sponsoredMembers.map((sponsoredMember) => (
                <li
                  key={sponsoredMember.id}
                  className="relative flex w-full flex-col items-center before:absolute before:left-[-1rem] before:top-6 before:h-px before:w-3 before:bg-slate-300 xl:w-auto xl:shrink-0 xl:before:left-0 xl:before:top-0 xl:before:h-7 xl:before:w-px"
                >
                  <div className="hidden h-7 xl:block" />
                  <NetworkBranch node={sponsoredMember} />
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

export default function MyNetwork() {
  const [network, setNetwork] = useState<MemberNetwork | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api
      .get<MemberNetwork>("/members/me/network")
      .then(({ data }) => {
        if (active) setNetwork(data);
      })
      .catch(() => {
        if (active) setError("Unable to load your network. Please try again later.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <DashboardLayout title="Associate Portal" navItems={memberNavItems}>
      <div className="mb-6">
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-gold">
          Associate network
        </p>
        <h1 className="text-2xl font-bold text-navy sm:text-3xl">My Network</h1>
        <p className="mt-1 text-sm text-charcoal/60">
          View your sponsors and the associates in your sponsored network.
        </p>
      </div>
      <Card>
        <p className="mb-3 text-xs text-charcoal/60">
          Scroll within this panel to explore the full network.
        </p>
        {network && (
          <div className="network-tree-viewport rounded-xl bg-slate-50/70 p-3 sm:p-6">
            <div className="flex w-max min-w-full flex-col items-center">
              {network.sponsorChain.map((sponsor) => (
                <div key={sponsor.id} className="flex w-full flex-col items-center xl:w-auto">
                  <NetworkNodeCard node={sponsor} />
                  <div className="h-7 w-px bg-slate-300" />
                </div>
              ))}
              <NetworkBranch node={network.member} isCurrent />
              {network.member.sponsoredMembers.length === 0 && (
                <p className="mt-4 rounded-full bg-white px-4 py-2 text-center text-sm text-charcoal/60 shadow-soft">
                  You have not sponsored any associates yet.
                </p>
              )}
            </div>
          </div>
        )}
        {loading && (
          <div
            role="status"
            aria-label="Loading network"
            className="network-tree-viewport flex items-center justify-center gap-4 rounded-xl bg-slate-50/70 p-6"
          >
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                aria-hidden="true"
                className="h-24 w-24 shrink-0 animate-pulse rounded-full bg-slate-200 sm:h-32 sm:w-32"
              />
            ))}
          </div>
        )}
        {error && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}
      </Card>
    </DashboardLayout>
  );
}
