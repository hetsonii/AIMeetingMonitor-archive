"""Performance monitoring and metrics collection utilities.

Provides decorators and utilities for tracking processing times, API metrics,
and resource usage across the dataProcessing module.
"""

import time
import functools
from typing import Callable, Dict, Any, Optional
from datetime import datetime
from collections import defaultdict
from threading import Lock
import logging

logger = logging.getLogger(__name__)


class MetricsCollector:
    """Thread-safe metrics collector for tracking performance data."""

    def __init__(self):
        """Initialize the metrics collector."""
        self._metrics: Dict[str, list] = defaultdict(list)
        self._counters: Dict[str, int] = defaultdict(int)
        self._lock = Lock()

    def record_duration(
        self,
        metric_name: str,
        duration_ms: float,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> None:
        """Record a duration metric.

        Args:
            metric_name: Name of the metric
            duration_ms: Duration in milliseconds
            metadata: Optional metadata to store with the metric
        """
        with self._lock:
            entry = {
                "timestamp": datetime.utcnow().isoformat() + "Z",
                "duration_ms": duration_ms,
            }
            if metadata:
                entry["metadata"] = metadata
            self._metrics[metric_name].append(entry)

    def increment_counter(self, counter_name: str, value: int = 1) -> None:
        """Increment a counter metric.

        Args:
            counter_name: Name of the counter
            value: Value to increment by (default: 1)
        """
        with self._lock:
            self._counters[counter_name] += value

    def get_stats(self, metric_name: str) -> Dict[str, Any]:
        """Get statistics for a duration metric.

        Args:
            metric_name: Name of the metric

        Returns:
            Dictionary containing min, max, avg, count, and recent values
        """
        with self._lock:
            values = self._metrics.get(metric_name, [])
            if not values:
                return {
                    "count": 0,
                    "min_ms": None,
                    "max_ms": None,
                    "avg_ms": None,
                    "recent": [],
                }

            durations = [v["duration_ms"] for v in values]
            return {
                "count": len(durations),
                "min_ms": min(durations),
                "max_ms": max(durations),
                "avg_ms": sum(durations) / len(durations),
                "recent": values[-10:],  # Last 10 entries
            }

    def get_counter(self, counter_name: str) -> int:
        """Get the current value of a counter.

        Args:
            counter_name: Name of the counter

        Returns:
            Current counter value
        """
        with self._lock:
            return self._counters.get(counter_name, 0)

    def get_all_metrics(self) -> Dict[str, Any]:
        """Get all metrics and counters.

        Returns:
            Dictionary containing all metrics and counters
        """
        with self._lock:
            return {
                "duration_metrics": {
                    name: self.get_stats(name) for name in self._metrics.keys()
                },
                "counters": dict(self._counters),
            }

    def reset(self) -> None:
        """Reset all metrics and counters."""
        with self._lock:
            self._metrics.clear()
            self._counters.clear()


# Global metrics collector instance
_global_collector = MetricsCollector()


def get_metrics_collector() -> MetricsCollector:
    """Get the global metrics collector instance.

    Returns:
        Global MetricsCollector instance
    """
    return _global_collector


def track_time(metric_name: Optional[str] = None, log_result: bool = True):
    """Decorator to track execution time of a function.

    Args:
        metric_name: Name for the metric (defaults to function name)
        log_result: Whether to log the execution time

    Returns:
        Decorated function

    Example:
        @track_time("transcription_processing")
        def process_audio(file_path):
            # ... processing logic
            pass
    """

    def decorator(func: Callable) -> Callable:
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            start_time = time.time()
            try:
                result = func(*args, **kwargs)
                return result
            finally:
                duration_ms = (time.time() - start_time) * 1000
                name = metric_name or f"{func.__module__}.{func.__name__}"

                # Record metric
                _global_collector.record_duration(name, duration_ms)

                # Log if requested
                if log_result:
                    logger.info(
                        f"{name} completed in {duration_ms:.2f}ms",
                        extra={"duration_ms": duration_ms},
                    )

        return wrapper

    return decorator


def track_async_time(metric_name: Optional[str] = None, log_result: bool = True):
    """Decorator to track execution time of an async function.

    Args:
        metric_name: Name for the metric (defaults to function name)
        log_result: Whether to log the execution time

    Returns:
        Decorated async function
    """

    def decorator(func: Callable) -> Callable:
        @functools.wraps(func)
        async def wrapper(*args, **kwargs):
            start_time = time.time()
            try:
                result = await func(*args, **kwargs)
                return result
            finally:
                duration_ms = (time.time() - start_time) * 1000
                name = metric_name or f"{func.__module__}.{func.__name__}"

                # Record metric
                _global_collector.record_duration(name, duration_ms)

                # Log if requested
                if log_result:
                    logger.info(
                        f"{name} completed in {duration_ms:.2f}ms",
                        extra={"duration_ms": duration_ms},
                    )

        return wrapper

    return decorator


class Timer:
    """Context manager for timing code blocks.

    Example:
        with Timer("audio_download") as timer:
            # ... download logic
            pass
        print(f"Download took {timer.duration_ms}ms")
    """

    def __init__(self, name: str, log_result: bool = True):
        """Initialize the timer.

        Args:
            name: Name for the timer
            log_result: Whether to log the result
        """
        self.name = name
        self.log_result = log_result
        self.start_time: Optional[float] = None
        self.duration_ms: Optional[float] = None

    def __enter__(self):
        """Start the timer."""
        self.start_time = time.time()
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        """Stop the timer and record metrics."""
        if self.start_time is not None:
            self.duration_ms = (time.time() - self.start_time) * 1000

            # Record metric
            _global_collector.record_duration(self.name, self.duration_ms)

            # Log if requested
            if self.log_result:
                logger.info(
                    f"{self.name} completed in {self.duration_ms:.2f}ms",
                    extra={"duration_ms": self.duration_ms},
                )
