# TDD

TDD was followed since the TDD class for major changes. Here are some examples of TDD usage.

#### Example 1

**Test First** (Commit: `e890f3a`)
- **Date**: Nov 8, 2025 14:58:40
- **Commit**: "Use persistent session, update scheduler, add tests"
- **What**: Added test for `/api/get_stats` endpoint in `test_meeting_api.py`
- Test verified:
  - Total meetings count
  - Total action items count
  - Total decisions count
  - Proper authentication requirements

#### Example 2:

**Bug Fixes After Testing** (Commit: `2372845`)
- **Date**: Nov 9, 2025 21:41:36
- **Commit**: "Fix bugs after testing"
- **What**: Fixed bugs discovered through running the tests
- Fixes included:
  - Fixed `email_queue.send_mail()` → `email_queue.put()` in scheduler
  - Fixed `datetime.now()` → `datetime.datetime.now()` import issues
  - Fixed security question salt handling in user update
  - Fixed user deletion query with proper joinedload
  - Added traceback logging for better error debugging

### Test Coverage

The project maintains **79% statement coverage** 

Run tests with:
```bash
python3 tests/run_tests.py
```