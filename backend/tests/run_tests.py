"""
Main test runner for the AI Meeting Monitor application with coverage.
"""
import pytest
import sys
from pathlib import Path

# Add the parent directory to Python path to access the app module
sys.path.insert(0, str(Path(__file__).parent.parent))


def run_tests():
    """Run all tests with comprehensive coverage reporting."""
    # Configure pytest arguments
    pytest_args = [
        '-v',  # Verbose output
        '--tb=short',  # Short traceback format
        '--strict-markers',  # Strict marker handling
        '--strict-config',  # Strict configuration
        '--color=yes',  # Colored output
        '--durations=10',  # Show 10 slowest tests
        '--cov=app',  # Coverage for app module
        '--cov-report=term-missing',  # Show missing lines in terminal
        '--cov-report=html:htmlcov',  # HTML coverage report
        '--cov-report=xml:coverage.xml',  # XML coverage report (for CI)
        '--cov-fail-under=75',  # Fail if coverage below 60%
        'tests/',  # Test directory
    ]
    
    print("🧪 Running AI Meeting Monitor Test Suite with Coverage...")
    print("=" * 60)
    
    # Run pytest with arguments
    exit_code = pytest.main(pytest_args)
    
    if exit_code == 0:
        print("\n✅ All tests passed!")
        print("📊 Coverage report generated:")
        print("   - Terminal: See above")
        print("   - HTML: Open htmlcov/index.html in your browser")
        print("   - XML: coverage.xml (for CI/CD)")
    else:
        print("\n❌ Some tests failed or coverage is below threshold")
    
    return exit_code


def run_tests_without_coverage():
    """Run tests without coverage for faster execution."""
    pytest_args = [
        '-v',
        '--tb=short',
        'tests/',
    ]
    return pytest.main(pytest_args)


def run_tests_with_markers(marker):
    """Run tests with specific markers."""
    pytest_args = [
        '-v',
        '--tb=short',
        '--cov=app',
        '--cov-report=term-missing',
        '-m', marker,
        'tests/',
    ]
    return pytest.main(pytest_args)


if __name__ == '__main__':
    import argparse
    
    parser = argparse.ArgumentParser(description='Run AI Meeting Monitor tests')
    parser.add_argument('--no-coverage', action='store_true', 
                       help='Run tests without coverage (faster)')
    parser.add_argument('--marker', type=str,
                       help='Run tests with specific marker (e.g., auth, integration)')
    
    args = parser.parse_args()
    
    if args.marker:
        exit_code = run_tests_with_markers(args.marker)
    elif args.no_coverage:
        exit_code = run_tests_without_coverage()
    else:
        exit_code = run_tests()
    
    sys.exit(exit_code)