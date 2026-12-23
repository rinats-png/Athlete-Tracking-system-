function s(t){return t?t.name==="AuthRetryableFetchError"?!1:t.name==="AuthSessionMissingError"?!0:t.status!=null&&t.status>=400&&t.status<500&&t.status!==408&&t.status!==429:!0}export{s as m};
