function isolateIdentifier(id) {
  return `\u2066${id}\u2069`;
}

export function createTimeZoneSelect(select, ids, messages) {
  const document = select.ownerDocument;
  const options = document.createDocumentFragment();
  const available = new Set(ids);
  const groups = new Map();

  for (const id of available) {
    const option = document.createElement("option");
    const label = id === "device" ? messages.deviceZone : messages.zones[id];
    option.value = id;
    option.textContent = label ?? isolateIdentifier(id);
    if (!label) {
      option.dir = "ltr";
      option.lang = "en";
    }

    const slash = id.indexOf("/");
    if (slash === -1) {
      options.append(option);
      continue;
    }

    const region = id.slice(0, slash);
    let group = groups.get(region);
    if (!group) {
      group = document.createElement("optgroup");
      group.label = messages.timeZoneRegions[region] ?? region;
      groups.set(region, group);
      options.append(group);
    }
    group.append(option);
  }

  select.replaceChildren(options);
  const firstGroup = select.querySelector("optgroup");
  let unavailableOption;

  return function selectTimeZone(id) {
    if (available.has(id)) {
      unavailableOption?.remove();
      unavailableOption = undefined;
    } else if (unavailableOption?.value !== id) {
      unavailableOption?.remove();
      unavailableOption = document.createElement("option");
      unavailableOption.value = id;
      unavailableOption.textContent = `${messages.unavailableTimeZone} (${isolateIdentifier(id)})`;
      unavailableOption.disabled = true;
      select.insertBefore(unavailableOption, firstGroup);
    }
    select.value = id;
  };
}
