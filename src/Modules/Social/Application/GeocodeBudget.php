<?php

namespace App\Modules\Social\Application;

class GeocodeBudget
{
    private int $maxCalls;
    private float $maxElapsedSeconds;
    /** @var callable(): float */
    private $clock;
    private float $startedAt;
    private int $callsUsed = 0;

    public function __construct(
        int $maxCalls = 10,
        float $maxElapsedSeconds = 15.0,
        ?callable $clock = null
    ) {
        $this->maxCalls = max(0, $maxCalls);
        $this->maxElapsedSeconds = max(0.0, $maxElapsedSeconds);
        $this->clock = $clock ?? static fn(): float => microtime(true);
        $this->startedAt = (float)($this->clock)();
    }

    public function consume(): bool
    {
        if ($this->isExhausted()) {
            return false;
        }

        $this->callsUsed++;
        return true;
    }

    public function getCallsUsed(): int
    {
        return $this->callsUsed;
    }

    public function isExhausted(): bool
    {
        if ($this->callsUsed >= $this->maxCalls) {
            return true;
        }

        $elapsed = (float)($this->clock)() - $this->startedAt;
        return $elapsed >= $this->maxElapsedSeconds;
    }
}
