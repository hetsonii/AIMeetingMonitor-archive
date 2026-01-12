drop function if exists upd_trig() cascade;
CREATE FUNCTION upd_trig() RETURNS trigger
   LANGUAGE plpgsql AS
$$BEGIN
   NEW.updated_at := timezone('utc', now());
   RETURN NEW;  
END;$$;

drop table if exists users cascade;
create table users (
    id serial primary key,
    username varchar(50) not null,
    fullname varchar(255) not null,
    organization varchar(255),
    email varchar(255) unique not null,
    salt varchar(64) not null,
    password varchar(64) not null,
    created_at  timestamptz default (timezone('utc', now())),
    updated_at  timestamptz default (timezone('utc', now())),
    state varchar(50) not null,
    verification_token varchar(255),
    verification_token_expiry timestamptz,
    reset_token varchar(255),
    reset_token_expiry timestamptz,
    last_mail_sent timestamptz,
    photo_url text
);

drop table if exists security_questions cascade;
create table security_questions (
    id serial primary key,
    user_id integer references users(id) on delete cascade,
    question text not null,
    salt varchar(64) not null,
    answer_hash varchar(64) not null
);

drop trigger if exists upd_trig on users;
CREATE TRIGGER upd_trig BEFORE UPDATE ON users
   FOR EACH ROW EXECUTE PROCEDURE upd_trig();

drop table if exists meetings cascade;

create table meetings (
    id serial primary key,
    owner integer references users(id) on delete cascade,
    link text not null,
    title varchar(255) not null,
    description text,
    start_time  timestamptz,
    end_time  timestamptz,
    created_at  timestamptz default (timezone('utc', now())),
    updated_at  timestamptz default (timezone('utc', now())),
    bot_join_time varchar(255),
    bot_leave_time varchar(255),
    transcript text,
    summary text,
    bot_token varchar(64) unique,
    user_override_join boolean default false,
    recording_session_id varchar(255),
    sentiment varchar(50),
    sentiment_score float,
    state varchar(50) not null
);

drop trigger if exists upd_trig on meetings;
CREATE TRIGGER upd_trig BEFORE UPDATE ON meetings
   FOR EACH ROW EXECUTE PROCEDURE upd_trig();

drop table if exists participants cascade;
create table participants (
    id serial primary key,
    meeting_id integer references meetings(id) on delete cascade,
    name varchar(255) not null,
    joined_at  varchar(255),
    left_at  varchar(255),
    participation_percent float,
    role varchar(255),
    small_summary text
);

drop table if exists media cascade;
create table media (
    id serial primary key,
    media_type varchar(50) not null,
    meeting_id integer references meetings(id) on delete cascade,
    file_path text not null,
    created  timestamptz default (timezone('utc', now()))
);

drop table if exists highlights cascade;
create table highlights (
    id serial primary key,
    highlight_type varchar(50) not null,
    highlight_time timestamptz,
    meeting_id integer references meetings(id) on delete cascade,
    transcript_from varchar(255),
    transcript_to varchar(255),
    summary_from varchar(255),
    summary_to varchar(255),
    priority varchar(50) not null default 'normal',
    status varchar(50) not null default 'open',
    description text not null
);

drop table if exists highlight_participants cascade;
create table highlight_participants (
    participant_id integer references participants(id) on delete cascade,
    highlight_id integer references highlights(id) on delete cascade,
    primary key (participant_id, highlight_id)
);

drop table if exists calendar_items cascade;
create table calendar_items (
    id serial primary key,
    item_type varchar(50) not null,
    meeting_id integer references meetings(id) on delete cascade,
    highlight_id integer references highlights(id) on delete cascade,
    created_at  timestamptz default (timezone('utc', now())),
    updated_at  timestamptz default (timezone('utc', now()))
);

drop trigger if exists upd_trig on calendar_items;
CREATE TRIGGER upd_trig BEFORE UPDATE ON calendar_items
   FOR EACH ROW EXECUTE PROCEDURE upd_trig();

drop table if exists sessions cascade;
CREATE TABLE sessions (
    id          SERIAL PRIMARY KEY,
    session_id  VARCHAR(255) UNIQUE,
    data        BYTEA,
    expiry      TIMESTAMP
);
