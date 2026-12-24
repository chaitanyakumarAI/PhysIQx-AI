import Link from "next/link";
import { Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { iconSize } from "@/constants/icons";

/** Compete for guests: friends need an account (the circle lives on the server). */
/** `sampleBoard`: the sample leaderboard is showing below (sample-data mode). */
export function CircleSignInCard({ sampleBoard = false }: { sampleBoard?: boolean }) {
  return (
    <Card padding="lg" className="flex flex-col gap-3 border-brand/25">
      <span className="inline-flex items-center gap-2 font-display text-lg font-bold">
        <Users size={iconSize.sm} className="text-brand" aria-hidden />
        Train with friends
      </span>
      <p className="text-sm text-foreground-secondary">
        Create a free account to add your training partner, see each other&apos;s week, and nudge each other.
        Your training so far comes with you.{sampleBoard && " The board below is sample data."}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button asChild>
          <Link href="/signup">Sign up</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/login">Log in</Link>
        </Button>
      </div>
    </Card>
  );
}
