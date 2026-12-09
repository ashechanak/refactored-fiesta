-- Extend only the explicitly fictional academy, using its existing example term and fees.
WITH demo_term AS (
  SELECT b.* FROM batches b
  WHERE b.name='IX Mathematics' AND b.branch_id='main' AND b.session_id='current'
    AND EXISTS (SELECT 1 FROM audit a WHERE a.tenant=b.tenant AND a.action='configured'
                AND a.entity='institute' AND a.message='Fictional academy workspace initialised')
)
INSERT INTO batches(tenant,id,name,class_id,subject_id,branch_id,session_id,capacity,fee_paise,starts_on,ends_on)
SELECT t.tenant, lower(hex(randomblob(16))), substr(level.name,7) || ' ' || subject.name, c.id, s.id,
       t.branch_id, t.session_id, t.capacity, t.fee_paise, t.starts_on, t.ends_on
FROM demo_term t
JOIN standard_catalogue level ON level.kind='class'
JOIN standard_catalogue subject ON subject.kind='subject' AND (subject.id<>'science' OR level.sort_order<=10)
JOIN catalogue c ON c.tenant=t.tenant AND c.kind='class' AND c.name=level.name
JOIN catalogue s ON s.tenant=t.tenant AND s.kind='subject' AND s.name=subject.name
WHERE NOT EXISTS (SELECT 1 FROM batches b WHERE b.tenant=t.tenant AND b.session_id=t.session_id AND b.branch_id=t.branch_id
                  AND ((b.class_id=c.id AND b.subject_id=s.id) OR b.name=substr(level.name,7) || ' ' || subject.name));
