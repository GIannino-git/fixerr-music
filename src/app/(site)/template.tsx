"use client";

import { MotionConfig, motion } from "framer-motion";

/**
 * Smooth page transition. Lives below the root layout so the music player never remounts.
 * The markup is the same on server and client (no branch on useReducedMotion, which is null
 * on the server and caused a hydration error for reduced-motion visitors). MotionConfig
 * reducedMotion="user" drops the movement for those visitors and keeps only the fade.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
        {children}
      </motion.div>
    </MotionConfig>
  );
}
