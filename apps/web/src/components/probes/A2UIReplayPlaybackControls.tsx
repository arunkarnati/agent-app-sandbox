"use client";

type A2UIReplayPlaybackControlsProps = {
  currentIndex: number;
  itemCount: number;
  itemLabel: string;
  sliderLabel: string;
  isPlaying: boolean;
  onReplayFromStart: () => void;
  onPause: () => void;
  onMoveToItem: (index: number) => void;
  playLabel?: string;
  playButtonFirst?: boolean;
  showPosition?: boolean;
  wrapperClassName?: string;
  buttonClassName?: string;
  playButtonClassName?: string;
  sliderClassName?: string;
};

export function A2UIReplayPlaybackControls({
  currentIndex,
  itemCount,
  itemLabel,
  sliderLabel,
  isPlaying,
  onReplayFromStart,
  onPause,
  onMoveToItem,
  playLabel = "Play from start",
  playButtonFirst = true,
  showPosition = true,
  wrapperClassName = "",
  buttonClassName = "rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50",
  playButtonClassName,
  sliderClassName = "mt-3 w-full accent-indigo-700",
}: A2UIReplayPlaybackControlsProps) {
  const itemNumber =
    itemCount === 0 ? 0 : Math.max(1, Math.min(currentIndex + 1, itemCount));
  const rangeValue = Math.max(itemNumber, 1);
  const rangeMax = Math.max(itemCount, 1);
  const previousButton = (
    <button
      type="button"
      disabled={isPlaying || currentIndex <= 0}
      onClick={() => onMoveToItem(currentIndex - 1)}
      className={buttonClassName}
    >
      Previous
    </button>
  );
  const playButton = (
    <button
      type="button"
      onClick={isPlaying ? onPause : onReplayFromStart}
      className={playButtonClassName ?? buttonClassName}
    >
      {isPlaying ? "Pause" : playLabel}
    </button>
  );
  const nextButton = (
    <button
      type="button"
      disabled={isPlaying || currentIndex >= itemCount - 1}
      onClick={() => onMoveToItem(currentIndex + 1)}
      className={buttonClassName}
    >
      Next
    </button>
  );

  return (
    <div className={wrapperClassName}>
      <div className="flex flex-wrap items-center gap-2">
        {playButtonFirst ? playButton : previousButton}
        {playButtonFirst ? previousButton : playButton}
        {nextButton}
        {showPosition ? (
          <span
            role="status"
            aria-live={isPlaying ? "off" : "polite"}
            className="text-xs text-slate-500"
          >
            {itemLabel} {itemNumber} of {itemCount}
            {isPlaying ? " · playing" : ""}
          </span>
        ) : null}
      </div>
      <input
        id="replay-position"
        name="replayPosition"
        type="range"
        min={1}
        max={rangeMax}
        value={rangeValue}
        aria-label={sliderLabel}
        aria-valuetext={`${itemLabel} ${itemNumber} of ${itemCount}`}
        disabled={itemCount < 2}
        onChange={(event) => onMoveToItem(Number(event.currentTarget.value) - 1)}
        className={sliderClassName}
      />
    </div>
  );
}
