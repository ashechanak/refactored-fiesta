-- Update the existing academy phone once. Preserve email contacts and later owner edits.
UPDATE institutes SET contact='8240777796'
WHERE id='vedzora' AND length(contact)=10 AND contact NOT GLOB '*[^0-9]*'
  AND substr(contact,-3)='731';
