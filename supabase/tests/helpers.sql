-- Test yordamchilari (faqat sinov uchun)
create schema t; grant usage on schema t to anon, authenticated;
create function t.expect_error(q text, must_contain text) returns void language plpgsql as $$
begin
  begin execute q;
  exception when others then
    if sqlerrm ilike '%' || must_contain || '%' then return; end if;
    raise exception 'KUTILGAN xato "%", lekin: %', must_contain, sqlerrm;
  end;
  raise exception 'KUTILGAN xato "%", lekin so''rov muvaffaqiyatli bajarildi: %', must_contain, q;
end $$;
create function t.affected(q text) returns int language plpgsql as $$
declare n int; begin execute q; get diagnostics n = row_count; return n; end $$;
create function t.is(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'XATO: %', msg; end if; end $$;
grant execute on all functions in schema t to anon, authenticated;

