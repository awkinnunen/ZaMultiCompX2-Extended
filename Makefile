BUNDLE = bin/ZaMultiCompX2Extended.lv2
DPF_REV = 95ca137d46fae634b70e5d6f2c62ace6de6e9323

.PHONY: all clean
all: dpf/Makefile.plugins.mk
	$(MAKE) -C plugin lv2
	$(MAKE) -C dpf/utils/lv2-ttl-generator
	cd $(BUNDLE) && ../../dpf/utils/lv2_ttl_generator ./ZaMultiCompX2Extended.so
	# DPF ends the port list at the first meter. Two inputs follow the meters.
	sed -i '/lv2:symbol "globalgain"/,+2 s/] \./] ,/' $(BUNDLE)/presets.ttl
	cat modgui.ttl >> $(BUNDLE)/manifest.ttl
	cp -r modgui COPYING NOTICE.DPF NOTICE.LV2 CREDITS.md $(BUNDLE)/

dpf/Makefile.plugins.mk:
	git init dpf
	git -C dpf fetch --depth=1 https://github.com/DISTRHO/DPF.git $(DPF_REV)
	git -C dpf checkout --detach FETCH_HEAD

clean:
	rm -rf build $(BUNDLE)
