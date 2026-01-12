# Import all models from individual files to maintain backward compatibility
from .base import Base, highlight_participants
from .user import User
from .security_question import SecurityQuestion
from .meeting import Meeting
from .participant import Participant
from .media import Media
from .highlight import Highlight
from .calendar_item import CalendarItem

if __name__ == "__main__":
    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session, joinedload
   
    engine = create_engine("postgresql+psycopg2://postgres:postgres@127.0.0.1:6543/amm", echo=True)
    session = Session(engine)
  
    _ = session.query(User).options(joinedload(User.security_questions, innerjoin=True)).all()
    session.rollback()
    session.rollback()
